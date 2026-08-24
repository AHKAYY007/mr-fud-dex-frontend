/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import React from "react";
import {
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
  useAccount,
} from "wagmi";
import { formatUnits } from "viem";
import { toast } from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import abi from "@/web3/ABIs/bonding-curve.json";
import { config } from "@/context/wagmi.config";
import { CONSTANTS } from "@/web3/config/constants";

/**
 * Reads the creator address and their pending rewards
 */
const bondingCurveAddress =
  CONSTANTS.CURVE_FACTORY_CONTRACT_ADRESS as `0x${string}`;
export const useCreatorRewards = (contractAddress: `0x${string}`) => {
  const { address } = useAccount();
  const { data, isLoading, error } = useReadContracts({
    contracts: [
      {
        address: contractAddress,
        abi,
        functionName: "creator",
      },
      {
        address: contractAddress,
        abi,
        functionName: "creatorsRewards",
        // Pass the connected user's address to get THEIR rewards
        args: address ? [address] : undefined,
      },
    ],
  });

  const creatorAddr = data?.[0]?.result as `0x${string}` | undefined;
  const pendingRaw = data?.[1]?.result as bigint | undefined;

  const pending = pendingRaw ? parseFloat(formatUnits(pendingRaw, 18)) : 0;

  return {
    creatorAddr,
    pending,
    pendingRaw,
    isLoading,
    error,
    refetch: () => {
      // Since useReadContracts doesn't provide refetch, we'll return a no-op
      // The query invalidation in the claim hook will handle refreshing
    },
  };
};

/**
 * Hook to claim creator rewards from bonding curve contract
 */
export function useClaimCreatorRewards(contractAddress: `0x${string}`) {
  const { address } = useAccount();
  const queryClient = useQueryClient();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
    config,
  });

  const claimCreatorRewards = async () => {
    if (!address) {
      toast.error("Please connect your wallet first");
      return;
    }

    if (!contractAddress) {
      toast.error("Invalid contract address");
      return;
    }

    try {
      writeContract({
        address: contractAddress,
        abi,
        functionName: "creatorWithdrawRewards",
        account: address,
      });
    } catch (error) {
      console.error("Claim creator rewards error:", error);
      toast.error("Failed to claim creator rewards");
    }
  };

  // Handle transaction success
  React.useEffect(() => {
    if (isSuccess) {
      toast.success("Creator rewards claimed successfully!");

      // Invalidate all queries to refresh the UI
      // Since we can't use specific query keys with wagmi's useReadContracts,
      // we'll invalidate all queries which will trigger a refetch
      queryClient.invalidateQueries();
    }
  }, [isSuccess, queryClient]);

  // Handle transaction error
  React.useEffect(() => {
    if (error) {
      console.error("Claim creator rewards error:", error);
      toast.error(error.message || "Failed to claim creator rewards");
    }
  }, [error]);

  return {
    claimCreatorRewards,
    isPending,
    isConfirming,
    isSuccess,
    hash,
  };
}
