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
  parseEther,
  maxUint256,
  isAddress,
  getAddress,
} from "viem";
import { CONSTANTS } from "@/web3/config/constants";
import { TokenItem } from "@/app/swap/TokenSelectorModal";
import toast from "react-hot-toast";

export const WBNB_ABI = [
  {
    name: "deposit",
    type: "function",
    stateMutability: "payable",
    inputs: [],
    outputs: [],
  },
  {
    name: "withdraw",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "wad", type: "uint256" }],
    outputs: [],
  },
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "allowance",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

/**
 * useTokenAllowance:
 * - Checks user balance for sellToken (and handles native BNB vs WBNB for Limit Orders)
 * - Checks if sellToken requires ERC20 approval against the spender
 * - Provides 1-click in-app wrapBNB and unwrapWBNB actions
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
      CONSTANTS.KYBERSWAP_BSC_LIMIT_ORDER_ADDRESS.toLowerCase() ||
    spenderAddress?.toLowerCase() ===
      CONSTANTS.OPENOCEAN_BSC_LIMIT_ORDER_ADDRESS.toLowerCase();

  const isNativeBNB =
    token.symbol === "BNB" ||
    token.address.toLowerCase() ===
      "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

  const tokenAddress = useMemo(() => {
    if (
      token.symbol === "BNB" ||
      token.address.toLowerCase() ===
        "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"
    ) {
      return getAddress(CONSTANTS.WBNB_CONTRACT_ADDRESS);
    }
    if (!token.address || !isAddress(token.address)) {
      if (token.symbol === "WBNB") {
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

  // 1. Native BNB Balance
  const { data: nativeBalanceData, refetch: refetchNativeBalance } = useBalance(
    {
      address: isConnected ? address : undefined,
      chainId: 56,
    },
  );

  // 2. Token ERC20 Balance
  const { data: rawErc20Balance, refetch: refetchErc20Balance } =
    useReadContract({
      address: !isNativeBNB ? tokenAddress : undefined,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: address && !isNativeBNB && tokenAddress ? [address] : undefined,
    });

  // 3. Dedicated WBNB Balance query for limit orders & wrapping
  const { data: rawWbnbBalance, refetch: _refetchWbnbBalance } =
    useReadContract({
      address: getAddress(CONSTANTS.WBNB_CONTRACT_ADDRESS),
      abi: erc20Abi,
      functionName: "balanceOf",
      args: address ? [address] : undefined,
    });

  const nativeBalance = nativeBalanceData?.formatted ?? "0";
  const wbnbBalance =
    typeof rawWbnbBalance === "bigint"
      ? formatUnits(rawWbnbBalance, 18)
      : typeof rawErc20Balance === "bigint" && token.symbol === "WBNB"
        ? formatUnits(rawErc20Balance, token.decimals || 18)
        : "0";

  const userBalance = useMemo(() => {
    if (!isConnected || !address) return "0";
    if (isNativeBNB) {
      return nativeBalance;
    }
    if (typeof rawErc20Balance === "bigint") {
      return formatUnits(rawErc20Balance, token.decimals || 18);
    }
    return "0";
  }, [
    isConnected,
    address,
    isNativeBNB,
    nativeBalance,
    rawErc20Balance,
    token.decimals,
  ]);

  // Detect if user has native BNB but needs WBNB for Limit Order
  const needsWrap = useMemo(() => {
    if (!isLimitOrderSpender || (!isNativeBNB && token.symbol !== "WBNB")) {
      return false;
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return false;

    const parsedWbnb = parseFloat(wbnbBalance);
    const parsedNative = parseFloat(nativeBalance);

    // If WBNB is insufficient but user has enough Native BNB
    return (
      parsedWbnb < parsedAmount && parsedNative + parsedWbnb >= parsedAmount
    );
  }, [
    isLimitOrderSpender,
    isNativeBNB,
    token.symbol,
    amount,
    wbnbBalance,
    nativeBalance,
  ]);

  const isInsufficientBalance = useMemo(() => {
    const parsedInput = parseFloat(amount);
    if (isNaN(parsedInput) || parsedInput <= 0) return false;

    if (isLimitOrderSpender && (isNativeBNB || token.symbol === "WBNB")) {
      const totalAvailable =
        parseFloat(wbnbBalance) + parseFloat(nativeBalance);
      return parsedInput > totalAvailable;
    }

    const parsedBal = parseFloat(userBalance);
    return parsedInput > parsedBal;
  }, [
    amount,
    isLimitOrderSpender,
    isNativeBNB,
    token.symbol,
    wbnbBalance,
    nativeBalance,
    userBalance,
  ]);

  // 3. Allowance Check (Always required for limit orders even if BNB/WBNB)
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
    if (!isConnected || !shouldCheckAllowance || needsWrap) return false;
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return false;

    if (typeof rawAllowance === "bigint") {
      const requiredBigInt = parseUnits(amount, token.decimals || 18);
      return rawAllowance < requiredBigInt;
    }
    return true;
  }, [
    isConnected,
    shouldCheckAllowance,
    needsWrap,
    amount,
    rawAllowance,
    token.decimals,
  ]);

  // 4. Contract Writes
  const {
    writeContractAsync,
    data: approveTxHash,
    isPending: isApproveSubmitting,
  } = useWriteContract();

  const { isLoading: isApproveConfirming, isSuccess: isApproveSuccess } =
    useWaitForTransactionReceipt({
      hash: approveTxHash,
      timeout: 90_000,
      pollingInterval: 2_000,
      // Follow speed-up / reprice replacements instead of waiting on a dead hash.
      onReplaced: () => {},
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
          (token.symbol === "BNB" || token.symbol === "WBNB") &&
          isLimitOrderSpender
            ? "WBNB"
            : token.symbol;
        toast.loading(
          displaySymbol === "WBNB" && isLimitOrderSpender
            ? "Approving WBNB (BNB is wrapped for limit orders)..."
            : `Approving ${displaySymbol}...`,
          { id: "approve-toast" },
        );

        const requiredAmount =
          typeof exactAmount === "bigint" ? exactAmount : maxUint256;

        const hash = await writeContractAsync({
          address: tokenAddress,
          abi: erc20Abi,
          functionName: "approve",
          args: [targetSpender, requiredAmount],
        });

        toast.loading(
          displaySymbol === "WBNB" && isLimitOrderSpender
            ? "Approval submitted (WBNB). Confirming on BSC..."
            : `Approval submitted. Confirming ${displaySymbol} on BSC...`,
          { id: "approve-toast" },
        );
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

  // 5. Seamless In-App 1-Click BNB -> WBNB Wrapping
  const wrapBNB = useCallback(
    async (wrapAmount: string) => {
      if (!isConnected || !address) return;
      try {
        toast.loading(`Wrapping ${wrapAmount} BNB to WBNB...`, {
          id: "wrap-toast",
        });

        const hash = await writeContractAsync({
          address: CONSTANTS.WBNB_CONTRACT_ADDRESS,
          abi: WBNB_ABI,
          functionName: "deposit",
          value: parseEther(wrapAmount),
        });

        toast.success(`Wrapped ${wrapAmount} BNB to WBNB!`, {
          id: "wrap-toast",
        });
        await Promise.all([
          refetchNativeBalance(),
          refetchErc20Balance(),
          refetchAllowance(),
        ]);
        return hash;
      } catch (err: unknown) {
        toast.dismiss("wrap-toast");
        const errorMsg = err instanceof Error ? err.message : String(err);
        if (errorMsg.toLowerCase().includes("rejected")) {
          toast.error("Wrap transaction was rejected.", { id: "wrap-toast" });
        } else {
          toast.error(`Failed to wrap BNB`, { id: "wrap-toast" });
        }
        throw err;
      }
    },
    [
      isConnected,
      address,
      writeContractAsync,
      refetchNativeBalance,
      refetchErc20Balance,
      refetchAllowance,
    ],
  );

  // 6. Seamless In-App 1-Click WBNB -> BNB Unwrapping
  const unwrapWBNB = useCallback(
    async (unwrapAmount: string) => {
      if (!isConnected || !address) return;
      try {
        toast.loading(`Unwrapping ${unwrapAmount} WBNB to BNB...`, {
          id: "unwrap-toast",
        });

        const hash = await writeContractAsync({
          address: CONSTANTS.WBNB_CONTRACT_ADDRESS,
          abi: WBNB_ABI,
          functionName: "withdraw",
          args: [parseEther(unwrapAmount)],
        });

        toast.success(`Unwrapped ${unwrapAmount} WBNB to BNB!`, {
          id: "unwrap-toast",
        });
        await Promise.all([
          refetchNativeBalance(),
          refetchErc20Balance(),
          refetchAllowance(),
        ]);
        return hash;
      } catch (err: unknown) {
        toast.dismiss("unwrap-toast");
        const errorMsg = err instanceof Error ? err.message : String(err);
        if (errorMsg.toLowerCase().includes("rejected")) {
          toast.error("Unwrap transaction was rejected.", {
            id: "unwrap-toast",
          });
        } else {
          toast.error(`Failed to unwrap WBNB`, { id: "unwrap-toast" });
        }
        throw err;
      }
    },
    [
      isConnected,
      address,
      writeContractAsync,
      refetchNativeBalance,
      refetchErc20Balance,
      refetchAllowance,
    ],
  );

  const refetchAll = useCallback(async () => {
    await Promise.all([
      refetchNativeBalance(),
      refetchErc20Balance(),
      refetchAllowance(),
    ]);
  }, [refetchNativeBalance, refetchErc20Balance, refetchAllowance]);

  return {
    userBalance,
    nativeBalance,
    wbnbBalance,
    needsWrap,
    isInsufficientBalance,
    needsApproval,
    isApproving: isApproveSubmitting || isApproveConfirming,
    isApproveSuccess,
    approveToken,
    wrapBNB,
    unwrapWBNB,
    refetchBalances: refetchAll,
    refetchAllowance,
  };
}
