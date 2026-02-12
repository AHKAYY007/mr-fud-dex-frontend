import { useWriteContract } from "wagmi";
import { parseEther, parseUnits } from "viem";
import { BuyParams } from "@/types/curve";
import abi from "@/web3/ABIs/bonding-curve.json";
import { useQueryClient } from "@tanstack/react-query";


export const useBuyToken = (contractAddress: `0x${string}`) => {
  const { writeContract } = useWriteContract();
      const queryClient = useQueryClient();

  const buy = ({
    bnbAmount,
    minTokensOut,
    referrer,
  }: BuyParams): Promise<`0x${string}`> => {
    return new Promise((resolve, reject) => {
      writeContract(
        {
          address: contractAddress,
          abi,
          functionName: "buy",
          args: [parseUnits(minTokensOut.toString(), 18), referrer],
          value: parseEther(bnbAmount.toString()),
        },
        {
          onSuccess: async (txHash) => {
            //  Invalidate all queries to refresh  // Or more targeted (recommended):
            await queryClient.invalidateQueries({ queryKey: ["balance"] });
            await queryClient.invalidateQueries({ queryKey: ["contractRead"] });

            resolve(txHash);
          },
          onError: (error) => {
            reject(error);
          },
        }
      );
    });
  };

  return { buy };
};
