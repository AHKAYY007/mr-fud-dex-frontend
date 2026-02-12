  import { useAccount, useReadContract } from "wagmi";
  import { formatUnits } from "viem";
  import OcicatABI from "@/web3/ABIs/ocicat-token-contract-abi.json";

  export function useTokenBalance(tokenAddress: `0x${string}`) {
    const { address } = useAccount();

    const {
      data: rawBalance,
      isLoading,
      error,
    } = useReadContract({
      address: tokenAddress,
      abi: OcicatABI,
      functionName: "balanceOf",
      args: address ? [address] : undefined,
    });

    const balance =
      typeof rawBalance === "bigint"
        ? formatUnits(rawBalance, 18)
        : "0";

    return {
      balance,
      isLoading,
      error,
    };
  }
