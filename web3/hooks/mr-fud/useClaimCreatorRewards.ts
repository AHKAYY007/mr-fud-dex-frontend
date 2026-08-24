import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import abi from "@/web3/ABIs/bonding-curve.json";

/**
 * Provides a function to claim creator rewards
 */
export const useClaimCreatorRewards = (contractAddress: `0x${string}`) => {
  const {
    writeContract,
    data: txHash,
    isPending: isWriting,
    error: writeError,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: confirmError,
  } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const claim = () =>
    writeContract({
      address: contractAddress,
      abi,
      functionName: "creatorWithdrawRewards",
    });

  return {
    claim,
    txHash,
    isWriting,
    isConfirming,
    isConfirmed,
    writeError,
    confirmError,
  };
};
