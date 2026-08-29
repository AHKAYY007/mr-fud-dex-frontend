/* eslint-disable no-restricted-syntax -- Web3 contract queries and address validation require type assertions */
import { useState, useEffect, useMemo } from "react";
import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { parseUnits, formatUnits, isAddress } from "viem";
import { CONSTANTS } from "@/web3/config/constants";
import PancakeRouterABI from "@/web3/ABIs/pancake-swap-v2-router-abi.json";
import BondingCurveABI from "@/web3/ABIs/bonding-curve.json";
import { TokenItem } from "@/app/swap/TokenSelectorModal";

export interface SwapQuoteResult {
  estimatedReceive: string;
  priceImpact: number;
  exchangeRate: number;
  minimumReceived: string;
  routePath: string[];
  routeType: "Bonding Curve" | "PancakeSwap V2" | "Direct";
  isLoading: boolean;
  error: string | null;
  refetchQuote: () => void;
}

/**
 * useSwapQuote:
 * - Computes real-time swap routing and quotes via TanStack React Query
 * - If token is in internal bonding curve: queries getTokensOut() or getMinEthOut()
 * - If token is graduated or standard BEP-20: queries PancakeSwap V2 getAmountsOut()
 * - Includes automatic debouncing, slippage tolerance calculation, and price impact estimation
 */
export function useSwapQuote(
  sellToken: TokenItem,
  buyToken: TokenItem,
  sellAmount: string,
  slippagePercent: number = 0.5,
  debounceMs: number = 400,
) {
  const [debouncedSellAmount, setDebouncedSellAmount] = useState(sellAmount);
  const publicClient = usePublicClient();

  // Debounce user input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSellAmount(sellAmount);
    }, debounceMs);
    return () => clearTimeout(handler);
  }, [sellAmount, debounceMs]);

  // Determine path addresses
  const WBNB = CONSTANTS.WBNB_CONTRACT_ADDRESS as `0x${string}`;
  const routerAddress =
    CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS as `0x${string}`;

  const sellAddress = useMemo(() => {
    return isAddress(sellToken.address)
      ? (sellToken.address as `0x${string}`)
      : WBNB;
  }, [sellToken.address, WBNB]);

  const buyAddress = useMemo(() => {
    return isAddress(buyToken.address)
      ? (buyToken.address as `0x${string}`)
      : WBNB;
  }, [buyToken.address, WBNB]);

  const isSellBNB =
    sellToken.symbol === "BNB" ||
    sellAddress.toLowerCase() === WBNB.toLowerCase();
  const isBuyBNB =
    buyToken.symbol === "BNB" ||
    buyAddress.toLowerCase() === WBNB.toLowerCase();

  // Route path array for DEX
  const dexPath = useMemo(() => {
    if (sellAddress.toLowerCase() === buyAddress.toLowerCase()) return [];
    if (isSellBNB || isBuyBNB) {
      return [sellAddress, buyAddress];
    }
    return [sellAddress, WBNB, buyAddress];
  }, [sellAddress, buyAddress, isSellBNB, isBuyBNB, WBNB]);

  const queryKey = useMemo(
    () => [
      "swapQuote",
      sellAddress,
      buyAddress,
      debouncedSellAmount,
      slippagePercent,
      sellToken.curveAddress,
      buyToken.curveAddress,
    ],
    [
      sellAddress,
      buyAddress,
      debouncedSellAmount,
      slippagePercent,
      sellToken.curveAddress,
      buyToken.curveAddress,
    ],
  );

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      const parsedAmount = parseFloat(debouncedSellAmount);
      if (isNaN(parsedAmount) || parsedAmount <= 0) {
        return {
          estimatedReceive: "",
          priceImpact: 0,
          exchangeRate: 0,
          minimumReceived: "",
          routePath: [],
          routeType: "Direct" as const,
        };
      }

      if (sellAddress.toLowerCase() === buyAddress.toLowerCase()) {
        return {
          estimatedReceive: debouncedSellAmount,
          priceImpact: 0,
          exchangeRate: 1,
          minimumReceived: debouncedSellAmount,
          routePath: [sellToken.symbol],
          routeType: "Direct" as const,
        };
      }

      if (!publicClient) {
        throw new Error("Public client not available");
      }

      const amountInUnits = parseUnits(
        debouncedSellAmount,
        sellToken.decimals || 18,
      );

      // Case A: Internal Bonding Curve Route
      const curveAddress = sellToken.curveAddress || buyToken.curveAddress;
      if (curveAddress && isAddress(curveAddress)) {
        const typedCurve = curveAddress as `0x${string}`;

        if (isSellBNB) {
          const tokensOut = (await publicClient.readContract({
            address: typedCurve,
            abi: BondingCurveABI,
            functionName: "getTokensOut",
            args: [amountInUnits],
          })) as bigint;

          const formattedOut = formatUnits(tokensOut, buyToken.decimals || 18);
          const rate = parseFloat(formattedOut) / parsedAmount;
          const minOut = (
            parseFloat(formattedOut) *
            (1 - slippagePercent / 100)
          ).toFixed(4);

          return {
            estimatedReceive: parseFloat(formattedOut).toFixed(4),
            priceImpact: 0.1,
            exchangeRate: rate,
            minimumReceived: minOut,
            routePath: [sellToken.symbol, buyToken.symbol],
            routeType: "Bonding Curve" as const,
          };
        } else if (isBuyBNB) {
          const ethOut = (await publicClient.readContract({
            address: typedCurve,
            abi: BondingCurveABI,
            functionName: "getMinEthOut",
            args: [amountInUnits],
          })) as bigint;

          const formattedOut = formatUnits(ethOut, 18);
          const rate = parseFloat(formattedOut) / parsedAmount;
          const minOut = (
            parseFloat(formattedOut) *
            (1 - slippagePercent / 100)
          ).toFixed(4);

          return {
            estimatedReceive: parseFloat(formattedOut).toFixed(4),
            priceImpact: 0.1,
            exchangeRate: rate,
            minimumReceived: minOut,
            routePath: [sellToken.symbol, buyToken.symbol],
            routeType: "Bonding Curve" as const,
          };
        }
      }

      // Case B: Standard DEX Route (PancakeSwap V2 Router)
      const amountsOut = (await publicClient.readContract({
        address: routerAddress,
        abi: PancakeRouterABI,
        functionName: "getAmountsOut",
        args: [amountInUnits, dexPath],
      })) as bigint[];

      const finalAmountOut = amountsOut[amountsOut.length - 1];
      const formattedOut = formatUnits(finalAmountOut, buyToken.decimals || 18);
      const outNum = parseFloat(formattedOut);
      const rate = outNum / parsedAmount;
      const minOut = (outNum * (1 - slippagePercent / 100)).toFixed(4);

      let impact = 0.05;
      if (sellToken.priceUSD > 0 && buyToken.priceUSD > 0) {
        const expectedOutUSD = parsedAmount * sellToken.priceUSD;
        const actualOutUSD = outNum * buyToken.priceUSD;
        if (expectedOutUSD > 0) {
          impact = Math.max(
            0,
            ((expectedOutUSD - actualOutUSD) / expectedOutUSD) * 100,
          );
        }
      }

      const pathSymbols = dexPath.map((addr) => {
        if (addr.toLowerCase() === sellAddress.toLowerCase())
          return sellToken.symbol;
        if (addr.toLowerCase() === buyAddress.toLowerCase())
          return buyToken.symbol;
        return "WBNB";
      });

      return {
        estimatedReceive:
          outNum > 0
            ? outNum < 0.0001
              ? "<0.0001"
              : outNum.toFixed(4)
            : "0.00",
        priceImpact: Number(impact.toFixed(2)),
        exchangeRate: rate,
        minimumReceived: minOut,
        routePath: pathSymbols,
        routeType: "PancakeSwap V2" as const,
      };
    },
    enabled: Boolean(publicClient && parseFloat(debouncedSellAmount) > 0),
    staleTime: 12_000,
    refetchInterval: 15_000,
  });

  return {
    estimatedReceive: data?.estimatedReceive ?? "",
    priceImpact: data?.priceImpact ?? 0,
    exchangeRate: data?.exchangeRate ?? 0,
    minimumReceived: data?.minimumReceived ?? "",
    routePath: data?.routePath ?? [],
    routeType: data?.routeType ?? "Direct",
    isLoading,
    error: error ? "Insufficient liquidity for this trade" : null,
    refetchQuote: refetch,
  };
}
