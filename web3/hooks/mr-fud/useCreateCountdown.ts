"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { toWei } from "@/lib/utils";
import { useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { toast } from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { CONSTANTS } from "@/web3/config/constants";
import abi from "@/web3/ABIs/countdown-adverts-contract-abi.json";

const CONTRACT_ADDRESS = CONSTANTS.COUNTDOWN_CONTRACT_ADDRESS as `0x${string}`;

export function useCreateCountdown() {
  const { writeContractAsync, isPending } = useWriteContract();
  const queryClient = useQueryClient();

  const createCountdown = async ({
    title,
    description,
    startTime,
    payableAmount,
  }: {
    title: string;
    description: string;
    startTime: bigint;
    payableAmount: string;
  }): Promise<`0x${string}`> => {
    const toastId = toast.loading("Creating countdown...");

    try {
      const txHash = await writeContractAsync({
        address: CONTRACT_ADDRESS,
        abi,
        functionName: "createCountdown",
        args: [title, description, startTime],
        value: BigInt(payableAmount),
      });

      if (!txHash) {
        throw new Error("Transaction was not sent. No hash returned.");
      }

      toast.success("Countdown created on-chain 🎉", {
        id: toastId,
        duration: 4000,
      });

      queryClient.invalidateQueries();
      return txHash as `0x${string}`;
    } catch (error) {
      toast.error(`${(error as Error)?.message || "Transaction failed"}`, {
        id: toastId,
        icon: "❌",
        duration: 4000,
      });
      throw error;
    }
  };

  return {
    createCountdown,
    isPending,
  };
}
