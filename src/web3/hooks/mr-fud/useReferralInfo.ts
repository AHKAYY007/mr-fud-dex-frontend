import { useReadContract } from "wagmi";
import abi from "@/web3/ABIs/bonding-curve.json";


export const useReferralInfo = (
  contractAddress: `0x${string}`,

  userAddress: `0x${string}`
) => {
  const { data: referrer } = useReadContract({
    address: contractAddress,
    abi,
    functionName: "referrerOf",
    args: [userAddress],
  });

  const { data: rewards } = useReadContract({
    address: contractAddress,
    abi,
    functionName: "referralRewards",
    args: [userAddress],
  });

  return {
    referrer,
    rewards,
  };
};
