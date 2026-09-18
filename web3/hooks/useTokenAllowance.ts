"use client";

import { useMemo, useCallback } from "react";
import {
  useAccount,
  useBalance,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import {
  erc20Abi,
  parseUnits,
  formatUnits,
  maxUint256,
  isAddress,
  getAddress,
} from "viem";
import { CONSTANTS } from "@/web3/config/constants";
import { TokenItem } from "@/app/swap/TokenSelectorModal";
import toast from "react-hot-toast";

/**
 * useTokenAllowance:
 * - Checks user balance for sellToken
 * - Checks if sellToken requires ERC20 approval against the spender (PancakeSwap Router or Bonding Curve)
 * - Provides approveToken() action and tracks approval transaction status
 */
export function useTokenAllowance(
  token: TokenItem,
  amount: string,
  spenderAddress?: `0x${string}`,
) {
  const { address, isConnected } = useAccount();

  const isLimitOrderSpender =
    spenderAddress?.toLowerCase() ===
    CONSTANTS.OPENOCEAN_BSC_LIMIT_ORDER_ADDRESS.toLowerCase();

  const isNativeBNB =
    token.symbol === "BNB" ||
    token.address.toLowerCase() ===
      CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase();

  const tokenAddress = useMemo(() => {
    if (!token.address || !isAddress(token.address)) {
      if (token.symbol === "BNB") {
        return getAddress(CONSTANTS.WBNB_CONTRACT_ADDRESS);
      }
      return undefined;
    }
    try {
      return getAddress(token.address);
    } catch {
      return undefined;
    }
  }, [token.address, token.symbol]);

  const targetSpender = useMemo(() => {
    if (spenderAddress && isAddress(spenderAddress)) {
      try {
        return getAddress(spenderAddress);
      } catch {
        // ignore
      }
    }
    if (token.curveAddress && isAddress(token.curveAddress)) {
      try {
        return getAddress(token.curveAddress);
      } catch {
        // ignore
      }
    }
    const defaultExchange = CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS;
    try {
      return isAddress(defaultExchange)
        ? getAddress(defaultExchange)
        : undefined;
    } catch {
      return undefined;
    }
  }, [spenderAddress, token.curveAddress]);

  // 1. User Balance Check
  const { data: nativeBalanceData, refetch: refetchNativeBalance } = useBalance(
    {
      address: isNativeBNB && isConnected ? address : undefined,
      chainId: 56,
    },
  );

  const { data: rawErc20Balance, refetch: refetchErc20Balance } =
    useReadContract({
      address: !isNativeBNB && tokenAddress ? tokenAddress : undefined,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: address && !isNativeBNB ? [address] : undefined,
    });

  const userBalance = useMemo(() => {
    if (!isConnected || !address) return "0";
    if (isNativeBNB) {
      return nativeBalanceData?.formatted ?? "0";
    }
    if (typeof rawErc20Balance === "bigint") {
      return formatUnits(rawErc20Balance, token.decimals || 18);
    }
    return "0";
  }, [
    isConnected,
    address,
    isNativeBNB,
    nativeBalanceData,
    rawErc20Balance,
    token.decimals,
  ]);

  const isInsufficientBalance = useMemo(() => {
    const parsedInput = parseFloat(amount);
    const parsedBal = parseFloat(userBalance);
    if (isNaN(parsedInput) || parsedInput <= 0) return false;
    return parsedInput > parsedBal;
  }, [amount, userBalance]);

  // 2. Allowance Check (Always required for limit orders even if BNB/WBNB)
  const shouldCheckAllowance = Boolean(
    tokenAddress && targetSpender && (!isNativeBNB || isLimitOrderSpender),
  );

  const { data: rawAllowance, refetch: refetchAllowance } = useReadContract({
    address: shouldCheckAllowance ? tokenAddress : undefined,
    abi: erc20Abi,
    functionName: "allowance",
    args:
      address && shouldCheckAllowance && targetSpender
        ? [address, targetSpender]
        : undefined,
  });

  const needsApproval = useMemo(() => {
    if (!isConnected || !shouldCheckAllowance) return false;
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return false;

    if (typeof rawAllowance === "bigint") {
      const requiredBigInt = parseUnits(amount, token.decimals || 18);
      return rawAllowance < requiredBigInt;
    }
    return true;
  }, [isConnected, shouldCheckAllowance, amount, rawAllowance, token.decimals]);

  // 3. Approval Write Contract
  const {
    writeContractAsync,
    data: approveTxHash,
    isPending: isApproveSubmitting,
  } = useWriteContract();

  const { isLoading: isApproveConfirming, isSuccess: isApproveSuccess } =
    useWaitForTransactionReceipt({
      hash: approveTxHash,
    });

  const approveToken = useCallback(
    async (exactAmount?: bigint) => {
      if (
        !tokenAddress ||
        !targetSpender ||
        (isNativeBNB && !isLimitOrderSpender)
      ) {
        return;
      }

      try {
        const displaySymbol =
          token.symbol === "BNB" && isLimitOrderSpender ? "WBNB" : token.symbol;
        toast.loading(`Approving ${displaySymbol}...`, { id: "approve-toast" });

        const requiredAmount =
          typeof exactAmount === "bigint" ? exactAmount : maxUint256;

        const hash = await writeContractAsync({
          address: tokenAddress,
          abi: erc20Abi,
          functionName: "approve",
          args: [targetSpender, requiredAmount],
        });

        toast.success(`Approval submitted!`, { id: "approve-toast" });
        return hash;
      } catch (err: unknown) {
        toast.dismiss("approve-toast");
        const errorMsg = err instanceof Error ? err.message : String(err);
        if (errorMsg.toLowerCase().includes("rejected")) {
          toast.error("Approval signature was rejected.", {
            id: "approve-toast",
          });
        } else {
          toast.error(`Failed to approve ${token.symbol}`, {
            id: "approve-toast",
          });
        }
        throw err;
      }
    },
    [
      tokenAddress,
      isNativeBNB,
      isLimitOrderSpender,
      token.symbol,
      writeContractAsync,
      targetSpender,
    ],
  );

  const refetchAll = useCallback(() => {
    if (isNativeBNB && !isLimitOrderSpender) {
      refetchNativeBalance();
    } else {
      refetchNativeBalance();
      refetchErc20Balance();
      refetchAllowance();
    }
  }, [
    isNativeBNB,
    isLimitOrderSpender,
    refetchNativeBalance,
    refetchErc20Balance,
    refetchAllowance,
  ]);

  return {
    userBalance,
    isInsufficientBalance,
    needsApproval,
    isApproving: isApproveSubmitting || isApproveConfirming,
    isApproveSuccess,
    approveToken,
    refetchBalances: refetchAll,
  };
}
