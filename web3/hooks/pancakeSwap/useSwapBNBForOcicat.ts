"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useWriteContract, useAccount } from "wagmi";
import { toast } from "react-hot-toast";
import routerAbi from "@/web3/ABIs/pancake-swap-v2-router-abi.json";
import { CONSTANTS } from "@/web3/config/constants";
import { useQueryClient } from "@tanstack/react-query";
import { waitForTransactionReceipt } from "wagmi/actions";
import { config } from "@/context/wagmi.config";

export const useSwapBNBForOcicat = () => {
  const queryClient = useQueryClient();
  const routerAddress =
    CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS as `0x${string}`;
  const { writeContract } = useWriteContract();
  const { address, isConnected } = useAccount();

  const swap = async ({
    amountInWei,
    minAmountOut,
    path,
    deadline,
  }: {
    amountInWei: bigint;
    minAmountOut: bigint;
    path: `0x${string}`[];
    deadline: number;
  }) => {
    if (!isConnected || !address) {
      toast.error("Please connect your wallet to buy Ocicat.");
      return;
    }

    const toastId = toast.loading("Swapping BNB for Ocicat...");

    return new Promise((resolve, reject) => {
      writeContract(
        {
          address: routerAddress,
          abi: routerAbi,
          functionName: "swapExactETHForTokens",
          args: [minAmountOut, path, address, deadline],
          value: amountInWei,
        },
        {
          onSuccess: async (txHash: `0x${string}`) => {
            try {
              const receipt = await waitForTransactionReceipt(config, {
                hash: txHash,
              });

              if (receipt.status === "success") {
                toast.success("Swap successful! 🎉", {
                  id: toastId,
                  duration: 4000,
                });
                queryClient.invalidateQueries();
                resolve(txHash);
              } else {
                toast.error("Swap failed on-chain. ❌", {
                  id: toastId,
                  duration: 4000,
                });
                reject(new Error("Transaction reverted"));
              }
            } catch (err) {
              toast.error("Error waiting for transaction confirmation.", {
                id: toastId,
                duration: 4000,
              });
              reject(err);
            }
          },
          onError: (error) => {
            toast.error(`${(error as Error)?.message || "Swap failed."}`, {
              id: toastId,
              icon: "❌",
              duration: 4000,
            });
            reject(error);
          },
        },
      );
    });
  };

  return { swap };
};
