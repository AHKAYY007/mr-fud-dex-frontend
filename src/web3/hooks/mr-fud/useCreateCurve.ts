"use client";
import { useWriteContract } from "wagmi";
import CurveFactoryABI from "@/web3/ABIs/curve-factory-contract-abi.json"
import toast from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { CONSTANTS } from "@/web3/config/constants";

const curveFactoryAddress = CONSTANTS.CURVE_FACTORY_CONTRACT_ADRESS;

export function useCreateCurve() {
  const { writeContract, isPending } = useWriteContract();
  const queryClient = useQueryClient();

  const createCurve = async (params: {
    name: string;
    symbol: string;
    migrationMcapEth: bigint;
    minHoldingForReferrer: bigint;
    vETH: bigint;
  }) => {
    const toastId = toast.loading("Creating curve...");

    return new Promise((resolve, reject) => {
      writeContract(
        {
          address: curveFactoryAddress as `0x${string}`,
          abi: CurveFactoryABI,
          functionName: "createCurve",
          args: [
            {
              name: params.name,
              symbol: params.symbol,
              migrationMcapEth: params.migrationMcapEth,
              minHoldingForReferrer: params.minHoldingForReferrer,
              vETH: params.vETH,
            },
          ],
        },
        {
          onSuccess: (txHash: `0x${string}`) => {
            toast.success("Curve created successfully!", {
              id: toastId,
              duration: 4000,
            });
            queryClient.invalidateQueries();
            resolve(txHash);
          },
          onError: (error) => {
            toast.error(
              `${(error as Error)?.message || "Curve creation failed"}`,
              {
                id: toastId,
                icon: "❌",
                duration: 4000,
              }
            );
            reject(error);
          },
        }
      );
    });
  };

  return {
    createCurve,
    isPending,
  };
}
