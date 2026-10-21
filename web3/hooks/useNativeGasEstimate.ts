"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useBalance, useGasPrice, usePublicClient } from "wagmi";
import type { Address, Hex } from "viem";

const GAS_BUFFER_PERCENT = BigInt(25);
const DEFAULT_FALLBACK_GAS_UNITS = BigInt(300_000);

export interface GasTransaction {
  to: Address;
  data: Hex;
  value?: bigint;
  fallbackGasUnits?: bigint;
}

/**
 * Estimates the real native BNB cost of the next on-chain action(s) instead of
 * relying on a fixed balance threshold.
 *
 * - `transactions` = null means "not ready yet" (quote still loading, wallet
 *   disconnected, etc.), so no gas verdict is produced.
 * - An empty array means the action costs no gas (e.g. a signed limit order).
 * - Native BNB spent by the transaction(s) is reserved before comparing the
 *   remaining balance against the estimated fee.
 */
export function useNativeGasEstimate(
  address: Address | undefined,
  transactions: GasTransaction[] | null,
) {
  const publicClient = usePublicClient({ chainId: 56 });
  const hasTransactions = Boolean(transactions && transactions.length > 0);
  const isEnabled = Boolean(address && transactions !== null);

  const { data: balanceData, isLoading: isBalanceLoading } = useBalance({
    address: isEnabled ? address : undefined,
    chainId: 56,
    query: {
      refetchInterval: 15_000,
    },
  });

  const { data: gasPrice, isLoading: isGasPriceLoading } = useGasPrice({
    chainId: 56,
    query: {
      enabled: isEnabled && hasTransactions,
      refetchInterval: 15_000,
    },
  });

  const transactionsKey = useMemo(
    () =>
      (transactions ?? [])
        .map(
          (tx) =>
            `${tx.to}:${tx.data}:${tx.value ?? BigInt(0)}:${tx.fallbackGasUnits ?? ""}`,
        )
        .join("|"),
    [transactions],
  );

  const { data: gasUnits, isLoading: isEstimateLoading } = useQuery({
    queryKey: ["nativeGasUnits", address, transactionsKey],
    enabled: Boolean(publicClient && address && hasTransactions),
    staleTime: 15_000,
    queryFn: async () => {
      if (!publicClient || !address || !transactions) return BigInt(0);

      let total = BigInt(0);
      for (const tx of transactions) {
        try {
          const estimate = await publicClient.estimateGas({
            account: address,
            to: tx.to,
            data: tx.data,
            value: tx.value,
          });
          total += estimate;
        } catch {
          total += tx.fallbackGasUnits ?? DEFAULT_FALLBACK_GAS_UNITS;
        }
      }
      return total;
    },
  });

  const reservedValue = useMemo(
    () =>
      (transactions ?? []).reduce(
        (sum, tx) => sum + (tx.value ?? BigInt(0)),
        BigInt(0),
      ),
    [transactions],
  );

  const availableGasWei = useMemo(() => {
    if (!balanceData) return undefined;
    return balanceData.value > reservedValue
      ? balanceData.value - reservedValue
      : BigInt(0);
  }, [balanceData, reservedValue]);

  const requiredGasWei = useMemo(() => {
    if (!gasPrice || !gasUnits || gasUnits === BigInt(0)) return undefined;
    return (
      (gasUnits * gasPrice * (BigInt(100) + GAS_BUFFER_PERCENT)) / BigInt(100)
    );
  }, [gasPrice, gasUnits]);

  const isLoading =
    isEnabled &&
    hasTransactions &&
    (isBalanceLoading || isGasPriceLoading || isEstimateLoading);

  const isInsufficientGas = Boolean(
    isEnabled &&
    !isLoading &&
    availableGasWei !== undefined &&
    requiredGasWei !== undefined &&
    availableGasWei < requiredGasWei,
  );

  return {
    isInsufficientGas,
    isLoading,
    availableGasWei,
    requiredGasWei,
  };
}
