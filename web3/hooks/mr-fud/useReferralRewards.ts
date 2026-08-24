/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import React from "react";
import {
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { formatEther, parseEther } from "viem";
import { toast } from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { config } from "@/context/wagmi.config";
import { useAccount } from "wagmi";
import bondingCurveAbi from "@/web3/ABIs/bonding-curve.json";

/**
 * Hook to get user's referral rewards from bonding curve contract
 */
export function useReferralRewards(curveAddress: `0x${string}`) {
  const { address } = useAccount();

  const { data, isLoading, error, refetch } = useReadContract({
    address: curveAddress,
    abi: bondingCurveAbi,
    functionName: "referralRewards",
    args: address ? [address] : undefined,
  });

  return {
    referralRewards: data ? Number(formatEther(data as bigint)) : 0,
    isLoading,
    error,
    refetch,
  };
}

/**
 * Hook to claim referral rewards from bonding curve contract
 */
export function useClaimReferralRewards(curveAddress: `0x${string}`) {
  const { address } = useAccount();
  const queryClient = useQueryClient();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
    config,
  });

  const claimReferralRewards = async () => {
    if (!address) {
      toast.error("Please connect your wallet first");
      return;
    }

    if (!curveAddress) {
      toast.error("Invalid contract address");
      return;
    }

    try {
      writeContract({
        address: curveAddress,
        abi: bondingCurveAbi,
        functionName: "withdrawReferralRewards",
        account: address,
      });
    } catch (error) {
      console.error("Claim referral rewards error:", error);
      toast.error("Failed to claim referral rewards");
    }
  };

  // Handle transaction success
  React.useEffect(() => {
    if (isSuccess) {
      toast.success("Referral rewards claimed successfully!");

      // Invalidate all queries to refresh the UI
      // Since we can't use specific query keys with wagmi's useReadContracts,
      // we'll invalidate all queries which will trigger a refetch
      queryClient.invalidateQueries();
    }
  }, [isSuccess, queryClient]);

  // Handle transaction error
  React.useEffect(() => {
    if (error) {
      console.error("Claim referral rewards error:", error);
      toast.error(error.message || "Failed to claim referral rewards");
    }
  }, [error]);

  return {
    claimReferralRewards,
    isPending,
    isConfirming,
    isSuccess,
    hash,
  };
}
