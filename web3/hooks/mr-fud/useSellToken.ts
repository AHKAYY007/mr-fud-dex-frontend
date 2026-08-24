import { useWriteContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { SellParams } from "@/types/curve";
import abi from "@/web3/ABIs/bonding-curve.json";

export const useSellToken = (contractAddress: `0x${string}`) => {
  const { writeContract } = useWriteContract();
  const queryClient = useQueryClient();

  const sell = ({
    tokenAmountIn,
    minEthOut,
  }: SellParams): Promise<`0x${string}`> => {
    return new Promise((resolve, reject) => {
      writeContract(
        {
          address: contractAddress,
          abi,
          functionName: "sell",
          args: [tokenAmountIn, minEthOut],
        },
        {
          onSuccess: async (txHash) => {
            // Invalidate wagmi-managed queries (balances, contract reads, etc.)

            // Or more targeted (recommended):
            await queryClient.invalidateQueries({ queryKey: ["balance"] });
            await queryClient.invalidateQueries({ queryKey: ["contractRead"] });

            resolve(txHash);
          },
          onError: (error) => {
            reject(error);
          },
        },
      );
    });
  };

  return { sell };
};
