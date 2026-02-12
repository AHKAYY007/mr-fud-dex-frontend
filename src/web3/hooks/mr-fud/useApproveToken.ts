"use client";

import { useWriteContract } from "wagmi";
import { useAccount } from "wagmi";
import { toast } from "react-hot-toast";


const erc20ABI = [
  {
    constant: false,
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ name: "", type: "bool" }],
    type: "function",
  },
];

export const useApproveToken = () => {
  const { writeContractAsync } = useWriteContract();
  const { address, isConnected } = useAccount();

  const approve = async ({
    tokenAddress,
    spender,
    amount,
  }: {
    tokenAddress: `0x${string}`;
    spender: `0x${string}`;
    amount: bigint;
  }) => {
    if (!isConnected || !address) {
      toast.error("Connect your wallet to approve tokens.");
      return;
    }

    const toastId = toast.loading("Approving...");

    try {
      const txHash = await writeContractAsync({
        address: tokenAddress,
        abi: erc20ABI,
        functionName: "approve",
        args: [spender, amount],
      });

      toast.success("Approved", {
        id: toastId,
        duration: 4000,
      });

      return txHash;
    } catch (error) {
      toast.error(`${(error as Error)?.message || "Approval failed."}`, {
        id: toastId,
        icon: "❌",
        duration: 4000,
      });
      throw error;
    }
  };

  return { approve };
};
