"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useWriteContract, usePublicClient } from "wagmi";
import CurveFactoryABI from "@/web3/ABIs/curve-factory-contract-abi.json";
import toast from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { CONSTANTS } from "@/web3/config/constants";

export interface CurvePayload {
  name: string;
  symbol: string;
  migrationMcapEth: bigint;
  isAntiFud: boolean;
  minHoldingForReferrer: bigint;
  vETH: bigint;
  buyOnLaunch: boolean;
  minTokensOut: bigint;
  _referrer: `0x${string}`;
  ethValue?: bigint;
}

const curveFactoryAddress =
  CONSTANTS.CURVE_FACTORY_CONTRACT_ADRESS as `0x${string}`;

export function useCreateCurve() {
  const { writeContractAsync, isPending } = useWriteContract();
  const publicClient = usePublicClient();
  const queryClient = useQueryClient();

  const createCurve = async (params: CurvePayload): Promise<`0x${string}`> => {
    const toastId = toast.loading("Creating curve...");

    try {
      const txHash = await writeContractAsync({
        address: curveFactoryAddress,
        abi: CurveFactoryABI,
        functionName: "createCurve",
        args: [params],
        value: params.ethValue ?? BigInt(0),
      });

      if (!txHash) throw new Error("No transaction hash returned");
      if (!publicClient) throw new Error("Public client not available");

      const receipt = await publicClient.waitForTransactionReceipt({
        hash: txHash,
      });

      if (receipt.status !== "success") {
        throw new Error("Transaction failed or reverted");
      }

      toast.success("Curve created successfully!", {
        id: toastId,
        duration: 4000,
      });

      queryClient.invalidateQueries();
      return txHash as `0x${string}`;
    } catch (error) {
      toast.error(`${(error as Error)?.message || "Curve creation failed"}`, {
        id: toastId,
        icon: "❌",
        duration: 4000,
      });
      throw error;
    }
  };

  return { createCurve, isPending };
}
