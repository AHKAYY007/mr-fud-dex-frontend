/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useMemo } from "react";
import { useReadContract } from "wagmi";
import { parseEther, formatUnits } from "viem";
import { useBNBPriceContext } from "@/web3/hooks/BNBPriceContext";
import abi from "@/web3/ABIs/bonding-curve.json";

export const useTokenPriceInUSD = (
  curveAddress: `0x${string}`,
  bnbAmount: number = 1,
) => {
  const { data: tokensOut, isLoading: loadingTokens } = useReadContract({
    address: curveAddress,
    abi,
    functionName: "getTokensOut",
    args: [parseEther(bnbAmount.toString())],
  });

  const { price: bnbPrice, loading: loadingBNB } = useBNBPriceContext();

  const tokenPriceInUSD = useMemo(() => {
    if (!tokensOut || !bnbPrice) return null;

    const tokens = parseFloat(formatUnits(tokensOut as bigint, 18));
    if (tokens === 0) return null;

    const pricePerTokenInBNB = bnbAmount / tokens;
    return (pricePerTokenInBNB * bnbPrice).toFixed(6);
  }, [tokensOut, bnbPrice, bnbAmount]);

  return {
    tokenPriceInUSD: tokenPriceInUSD ?? "0.000000",
    isLoading: loadingTokens || loadingBNB,
    isReady: !!tokensOut && !!bnbPrice,
  };
};
