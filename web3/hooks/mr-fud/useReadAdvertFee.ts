"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useReadContracts } from "wagmi";
import { useEffect, useState } from "react";
import { CONSTANTS } from "@/web3/config/constants";
import abi from "@/web3/ABIs/countdown-adverts-contract-abi.json";

const CONTRACT_ADDRESS = CONSTANTS.COUNTDOWN_CONTRACT_ADDRESS as `0x${string}`;

export function useAdvertFee() {
  const [advertFee, setAdvertFee] = useState<bigint | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const { data, error, isPending, refetch } = useReadContracts({
    contracts: [
      {
        address: CONTRACT_ADDRESS,
        abi,
        functionName: "advertFee",
      },
    ],
    query: {
      enabled: true,
      staleTime: 1000 * 60, // 1 minute cache
      refetchOnWindowFocus: true,
    },
  });

  useEffect(() => {
    if (data?.[0]?.result !== undefined) {
      setAdvertFee(data[0].result as bigint);
      setIsError(false);
    } else if (error) {
      setIsError(true);
    }
    setIsLoading(isPending);
  }, [data, error, isPending]);

  return {
    advertFee,
    isLoading,
    isError,
    refetchAdvertFee: refetch,
  };
}
