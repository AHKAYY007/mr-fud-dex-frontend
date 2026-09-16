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

  const isLimitOrder =
    Boolean(spenderAddress) &&
    spenderAddress?.toLowerCase() ===
      CONSTANTS.OPENOCEAN_BSC_LIMIT_ORDER_ADDRESS.toLowerCase();

  const isNativeBNB =
    !isLimitOrder &&
    (token.symbol === "BNB" ||
      token.address.toLowerCase() ===
        CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase());

  const tokenAddress = useMemo(() => {
    if (!token.address || !isAddress(token.address)) return undefined;
    try {
      return getAddress(token.address);
    } catch {
      return undefined;
    }
  }, [token.address]);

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

  // 2. Allowance Check
  const { data: rawAllowance, refetch: refetchAllowance } = useReadContract({
    address:
      !isNativeBNB && tokenAddress && targetSpender ? tokenAddress : undefined,
    abi: erc20Abi,
    functionName: "allowance",
    args:
      address && !isNativeBNB && targetSpender
        ? [address, targetSpender]
        : undefined,
  });

  const needsApproval = useMemo(() => {
    if (isNativeBNB || !isConnected) return false;
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return false;

    if (typeof rawAllowance === "bigint") {
      const requiredBigInt = parseUnits(amount, token.decimals || 18);
      return rawAllowance < requiredBigInt;
    }
    return true;
  }, [isNativeBNB, isConnected, amount, rawAllowance, token.decimals]);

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
      if (!tokenAddress || !targetSpender || isNativeBNB) return;

      try {
        toast.loading(`Approving ${token.symbol}...`, { id: "approve-toast" });

        const parsedInput = parseFloat(amount);
        const parsedBal = parseFloat(userBalance);
        // Approve at least the user's current token balance (or the input amount if higher)
        // This avoids decimal rounding traps while keeping spending limit <= wallet balance for Trust Wallet
        const approveUnits =
          !isNaN(parsedBal) && parsedBal > 0
            ? parseUnits(userBalance, token.decimals || 18)
            : !isNaN(parsedInput) && parsedInput > 0
              ? parseUnits(amount, token.decimals || 18)
              : maxUint256;

        const requiredAmount =
          typeof exactAmount === "bigint" ? exactAmount : approveUnits;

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
      token.symbol,
      token.decimals,
      amount,
      userBalance,
      writeContractAsync,
      targetSpender,
    ],
  );

  const refetchAll = useCallback(() => {
    if (isNativeBNB) {
      refetchNativeBalance();
    } else {
      refetchErc20Balance();
      refetchAllowance();
    }
  }, [
    isNativeBNB,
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
