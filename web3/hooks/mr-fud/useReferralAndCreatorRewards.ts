/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useReadContracts } from "wagmi";
import { formatUnits } from "viem";
import { useQuery } from "@tanstack/react-query";
import abi from "@/web3/ABIs/bonding-curve.json";

export const useReferralAndCreatorRewards = (
  contractAddress: `0x${string}`,
  userAddress: `0x${string}`,
) => {
  const { data, isLoading, error } = useReadContracts({
    contracts: [
      {
        address: contractAddress,
        abi,
        functionName: "referralRewards",
        args: [userAddress],
      },
      {
        address: contractAddress,
        abi,
        functionName: "creatorsRewards",
        args: [userAddress],
      },
    ],
  });

  const referralReward = data?.[0]?.result
    ? parseFloat(formatUnits(data[0].result as bigint, 18))
    : 0;

  const creatorReward = data?.[1]?.result
    ? parseFloat(formatUnits(data[1].result as bigint, 18))
    : 0;

  return {
    referralReward,
    creatorReward,
    isLoading,
    error,
  };
};
