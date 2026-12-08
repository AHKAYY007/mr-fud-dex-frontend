/* eslint-disable no-restricted-syntax -- Web3 contract queries and address validation require type assertions */
import { useState, useEffect, useMemo } from "react";
import { usePublicClient, useAccount } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { parseUnits, formatUnits, isAddress, isHex } from "viem";
import { CONSTANTS } from "@/web3/config/constants";
import PancakeRouterABI from "@/web3/ABIs/pancake-swap-v2-router-abi.json";
import BondingCurveABI from "@/web3/ABIs/bonding-curve.json";
import { TokenItem, NATIVE_BNB_ADDRESS } from "@/app/swap/TokenSelectorModal";
import { fetchOpenOceanQuote } from "@/lib/api/openocean";
import { toPlainString } from "@/lib/utils";

export interface SwapQuoteResult {
  estimatedReceive: string;
  priceImpact: number;
  effectiveSlippage: number;
  exchangeRate: number;
  minimumReceived: string;
  minOutUnits?: string;
  routePath: string[];
  routeType:
    | "Bonding Curve"
    | "OpenOcean Aggregator"
    | "KyberSwap Aggregator"
    | "PancakeSwap V2"
    | "Direct";
  platformFee?: {
    bps: number;
    amount: string;
    amountUsd?: string;
    symbol: string;
  };
  txTo?: `0x${string}`;
  txData?: `0x${string}`;
  txValue?: bigint;
  isLoading: boolean;
  isRateLimited: boolean;
  error: string | null;
  refetchQuote: () => void;
}

const STABLECOIN_SYMBOLS = new Set([
  "USDT",
  "USDC",
  "BUSD",
  "DAI",
  "FDUSD",
  "TUSD",
  "USDD",
]);

/**
 * useSwapQuote:
 * - Computes real-time swap routing and quotes via TanStack React Query
 * - If token is in internal bonding curve: queries getTokensOut() or getMinEthOut()
 * - If token is graduated or standard BEP-20: queries OpenOcean DEX Aggregator API with fallback to PancakeSwap V2
 * - Supports real dynamic auto-slippage (stablecoin pair detection, GoPlus token taxes, and price impact scaling)
 */
export function useSwapQuote(
  sellToken: TokenItem,
  buyToken: TokenItem,
  sellAmount: string,
  slippagePercent: number = 1.0,
  debounceMs: number = 1500,
  isAutoSlippage: boolean = false,
  isEnabled: boolean = true,
) {
  const [debouncedSellAmount, setDebouncedSellAmount] = useState(sellAmount);
  const publicClient = usePublicClient();
  const { address: userAddress } = useAccount();

  // Debounce user input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSellAmount(sellAmount);
    }, debounceMs);
    return () => clearTimeout(handler);
  }, [sellAmount, debounceMs]);

  // Determine path addresses
  const WBNB = CONSTANTS.WBNB_CONTRACT_ADDRESS;
  const routerAddress = CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS;

  const isSellBNB =
    sellToken.symbol === "BNB" ||
    sellToken.address.toLowerCase() === NATIVE_BNB_ADDRESS.toLowerCase();
  const isBuyBNB =
    buyToken.symbol === "BNB" ||
    buyToken.address.toLowerCase() === NATIVE_BNB_ADDRESS.toLowerCase();

  const isSellWBNB = sellToken.symbol === "WBNB";
  const isBuyWBNB = buyToken.symbol === "WBNB";

  const isDirectWrap = isSellBNB && isBuyWBNB;
  const isDirectUnwrap = isSellWBNB && isBuyBNB;

  const sellAddress = useMemo(() => {
    if (isSellBNB) return WBNB;
    return isAddress(sellToken.address) ? sellToken.address : WBNB;
  }, [isSellBNB, sellToken.address, WBNB]);

  const buyAddress = useMemo(() => {
    if (isBuyBNB) return WBNB;
    return isAddress(buyToken.address) ? buyToken.address : WBNB;
  }, [isBuyBNB, buyToken.address, WBNB]);

  // Route path array for DEX
  const dexPath = useMemo(() => {
    if (isDirectWrap || isDirectUnwrap) return [sellAddress, buyAddress];
    if (sellAddress.toLowerCase() === buyAddress.toLowerCase()) return [];

    const wbnbLower = WBNB.toLowerCase();
    const sellIsWbnb = sellAddress.toLowerCase() === wbnbLower;
    const buyIsWbnb = buyAddress.toLowerCase() === wbnbLower;

    // Never insert WBNB as an intermediate hop when one side is already WBNB,
    // otherwise the router receives paths like WBNB -> WBNB -> TOKEN and reverts.
    if (isSellBNB || isBuyBNB || sellIsWbnb || buyIsWbnb) {
      return [sellAddress, buyAddress];
    }
    return [sellAddress, WBNB, buyAddress];
  }, [
    isDirectWrap,
    isDirectUnwrap,
    sellAddress,
    buyAddress,
    isSellBNB,
    isBuyBNB,
    WBNB,
  ]);

  const queryKey = useMemo(
    () => [
      "swapQuote",
      sellToken.symbol,
      buyToken.symbol,
      sellAddress,
      buyAddress,
      debouncedSellAmount,
      isAutoSlippage ? "auto" : slippagePercent,
      sellToken.curveAddress,
      buyToken.curveAddress,
    ],
    [
      sellToken.symbol,
      buyToken.symbol,
      sellAddress,
      buyAddress,
      debouncedSellAmount,
      isAutoSlippage,
      slippagePercent,
      sellToken.curveAddress,
      buyToken.curveAddress,
    ],
  );

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      const isStablecoinPair =
        STABLECOIN_SYMBOLS.has(sellToken.symbol.toUpperCase()) &&
        STABLECOIN_SYMBOLS.has(buyToken.symbol.toUpperCase());

      const maxTokenTax = Math.max(
        sellToken.sellTax || 0,
        buyToken.buyTax || 0,
        buyToken.sellTax || 0,
      );

      const defaultAutoSlippage = isStablecoinPair
        ? 0.1
        : maxTokenTax > 0
          ? Math.ceil(maxTokenTax + 1.0)
          : 1.0;

      const fallbackSlippage = isAutoSlippage
        ? defaultAutoSlippage
        : maxTokenTax > 0
          ? Math.max(slippagePercent, Math.ceil(maxTokenTax + 0.5))
          : slippagePercent;

      const parsedAmount = parseFloat(debouncedSellAmount);
      if (isNaN(parsedAmount) || parsedAmount <= 0) {
        return {
          estimatedReceive: "",
          priceImpact: 0,
          effectiveSlippage: fallbackSlippage,
          exchangeRate: 0,
          minimumReceived: "",
          routePath: [],
          routeType: "Direct" as const,
        };
      }

      if (isDirectWrap || isDirectUnwrap) {
        return {
          estimatedReceive: debouncedSellAmount,
          priceImpact: 0,
          effectiveSlippage: 0,
          exchangeRate: 1,
          minimumReceived: debouncedSellAmount,
          routePath: [sellToken.symbol, buyToken.symbol],
          routeType: "Direct" as const,
        };
      }

      if (sellAddress.toLowerCase() === buyAddress.toLowerCase()) {
        return {
          estimatedReceive: debouncedSellAmount,
          priceImpact: 0,
          effectiveSlippage: 0,
          exchangeRate: 1,
          minimumReceived: debouncedSellAmount,
          routePath: [sellToken.symbol],
          routeType: "Direct" as const,
        };
      }

      const amountInUnits = parseUnits(
        debouncedSellAmount,
        sellToken.decimals || 18,
      );

      // Case A: Internal Bonding Curve Route
      const curveAddress = sellToken.curveAddress || buyToken.curveAddress;
      if (curveAddress && isAddress(curveAddress) && publicClient) {
        const typedCurve = curveAddress;
        const curveEffectiveSlippage = isAutoSlippage
          ? maxTokenTax > 0
            ? Math.ceil(maxTokenTax + 1.0)
            : 1.0
          : maxTokenTax > 0
            ? Math.max(slippagePercent, Math.ceil(maxTokenTax + 0.5))
            : slippagePercent;

        if (isSellBNB) {
          const tokensOut = (await publicClient.readContract({
            address: typedCurve,
            abi: BondingCurveABI,
            functionName: "getTokensOut",
            args: [amountInUnits],
          })) as bigint;

          const formattedOut = formatUnits(tokensOut, buyToken.decimals || 18);
          const outNumEst = parseFloat(formattedOut);
          const rate = outNumEst / parsedAmount;

          const slippageFactor = BigInt(
            Math.floor((100 - curveEffectiveSlippage) * 1000),
          );
          const minOutBigInt = (tokensOut * slippageFactor) / BigInt(100000);
          const minOutStr = minOutBigInt.toString();
          const outNumMin = parseFloat(
            formatUnits(minOutBigInt, buyToken.decimals || 18),
          );
          const minOut =
            outNumMin > 0
              ? outNumMin >= 1
                ? outNumMin.toFixed(4)
                : toPlainString(Number(outNumMin.toPrecision(6)))
              : "0.00";

          const estReceive =
            outNumEst > 0
              ? outNumEst >= 1
                ? outNumEst.toFixed(4)
                : toPlainString(Number(outNumEst.toPrecision(6)))
              : "0.00";

          return {
            estimatedReceive: estReceive,
            priceImpact: 0.1,
            effectiveSlippage: curveEffectiveSlippage,
            exchangeRate: rate,
            minimumReceived: minOut,
            minOutUnits: minOutStr,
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
          const outNumEst = parseFloat(formattedOut);
          const rate = outNumEst / parsedAmount;

          const slippageFactor = BigInt(
            Math.floor((100 - curveEffectiveSlippage) * 1000),
          );
          const minOutBigInt = (ethOut * slippageFactor) / BigInt(100000);
          const minOutStr = minOutBigInt.toString();
          const outNumMin = parseFloat(formatUnits(minOutBigInt, 18));
          const minOut =
            outNumMin > 0
              ? outNumMin >= 1
                ? outNumMin.toFixed(4)
                : toPlainString(Number(outNumMin.toPrecision(6)))
              : "0.00";

          const estReceive =
            outNumEst > 0
              ? outNumEst >= 1
                ? outNumEst.toFixed(4)
                : toPlainString(Number(outNumEst.toPrecision(6)))
              : "0.00";

          return {
            estimatedReceive: estReceive,
            priceImpact: 0.1,
            effectiveSlippage: curveEffectiveSlippage,
            exchangeRate: rate,
            minimumReceived: minOut,
            minOutUnits: minOutStr,
            routePath: [sellToken.symbol, buyToken.symbol],
            routeType: "Bonding Curve" as const,
          };
        }
      }

      // Case B: OpenOcean Aggregator Route
      let isAggregatorRateLimited = false;
      try {
        const initialSlippage = isAutoSlippage
          ? defaultAutoSlippage
          : slippagePercent;

        const openOceanRes = await fetchOpenOceanQuote({
          inTokenAddress: isSellBNB
            ? "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE"
            : sellAddress,
          outTokenAddress: isBuyBNB
            ? "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE"
            : buyAddress,
          amount: debouncedSellAmount,
          inTokenDecimals: sellToken.decimals || 18,
          slippage: initialSlippage,
          account: userAddress,
        });

        if (openOceanRes.code === 429) {
          isAggregatorRateLimited = true;
        }

        if (openOceanRes.code === 200 && openOceanRes.data) {
          const ooData = openOceanRes.data;
          const rawOut = formatUnits(
            BigInt(ooData.outAmount),
            buyToken.decimals || 18,
          );
          const outNum = parseFloat(rawOut);
          const rate = outNum / parsedAmount;
          const impact = parseFloat(ooData.price_impact || "0");

          let finalSlippage = initialSlippage;
          if (isAutoSlippage) {
            if (isStablecoinPair) {
              finalSlippage = 0.1;
            } else if (maxTokenTax > 0) {
              finalSlippage = Math.ceil(maxTokenTax + 1.0);
            } else if (impact > 0.5) {
              finalSlippage = Math.min(
                49,
                Math.max(1.0, Math.ceil(impact * 1.25)),
              );
            } else {
              finalSlippage = 1.0;
            }
          } else {
            if (maxTokenTax > 0) {
              finalSlippage = Math.max(
                slippagePercent,
                Math.ceil(maxTokenTax + 0.5),
              );
            } else {
              finalSlippage = slippagePercent;
            }
          }

          const slippageFactor = BigInt(
            Math.floor((100 - finalSlippage) * 1000),
          );
          const minOutBigInt =
            (BigInt(ooData.outAmount) * slippageFactor) / BigInt(100000);
          const minOutStr = minOutBigInt.toString();
          const outNumMin = parseFloat(
            formatUnits(minOutBigInt, buyToken.decimals || 18),
          );
          const minOut =
            outNumMin > 0
              ? outNumMin >= 1
                ? outNumMin.toFixed(4)
                : toPlainString(Number(outNumMin.toPrecision(6)))
              : "0.00";

          const estReceive =
            outNum > 0
              ? outNum >= 1
                ? outNum.toFixed(4)
                : toPlainString(Number(outNum.toPrecision(6)))
              : "0.00";

          const isKyberSwap = ooData.provider === "kyberswap";

          return {
            estimatedReceive: estReceive,
            priceImpact: Number(impact.toFixed(2)),
            effectiveSlippage: finalSlippage,
            exchangeRate: rate,
            minimumReceived: minOut,
            minOutUnits: minOutStr,
            routePath: [
              sellToken.symbol,
              isKyberSwap ? "KyberSwap" : "OpenOcean",
              buyToken.symbol,
            ],
            routeType: isKyberSwap
              ? ("KyberSwap Aggregator" as const)
              : ("OpenOcean Aggregator" as const),
            platformFee: ooData.fee
              ? {
                  bps: ooData.fee.bps,
                  amount: ooData.fee.amount,
                  amountUsd: ooData.fee.amountUsd,
                  symbol: sellToken.symbol,
                }
              : undefined,
            txTo: ooData.to ? ooData.to : undefined,
            txData: isHex(ooData.data) ? ooData.data : undefined,
            txValue: ooData.value ? BigInt(ooData.value) : undefined,
            isRateLimited: false,
          };
        }
      } catch {
        // Fallback to PancakeSwap V2 below
      }

      // Case C: Standard Fallback (PancakeSwap V2 Router)
      if (!publicClient) {
        throw new Error("Public client not available for fallback query");
      }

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

      let finalSlippage = fallbackSlippage;
      if (isAutoSlippage) {
        if (isStablecoinPair) {
          finalSlippage = 0.1;
        } else if (maxTokenTax > 0) {
          finalSlippage = Math.ceil(maxTokenTax + 1.0);
        } else if (impact > 0.5) {
          finalSlippage = Math.min(49, Math.max(1.0, Math.ceil(impact * 1.25)));
        } else {
          finalSlippage = 1.0;
        }
      } else {
        if (maxTokenTax > 0) {
          finalSlippage = Math.max(
            slippagePercent,
            Math.ceil(maxTokenTax + 0.5),
          );
        } else {
          finalSlippage = slippagePercent;
        }
      }

      const slippageFactor = BigInt(Math.floor((100 - finalSlippage) * 1000));
      const minOutBigInt = (finalAmountOut * slippageFactor) / BigInt(100000);
      const minOutStr = minOutBigInt.toString();
      const outNumMin = parseFloat(
        formatUnits(minOutBigInt, buyToken.decimals || 18),
      );
      const minOut =
        outNumMin > 0
          ? outNumMin >= 1
            ? outNumMin.toFixed(4)
            : toPlainString(Number(outNumMin.toPrecision(6)))
          : "0.00";

      const pathSymbols = dexPath.map((addr) => {
        if (addr.toLowerCase() === sellAddress.toLowerCase())
          return sellToken.symbol;
        if (addr.toLowerCase() === buyAddress.toLowerCase())
          return buyToken.symbol;
        return "WBNB";
      });

      const estReceive =
        outNum > 0
          ? outNum >= 1
            ? outNum.toFixed(4)
            : toPlainString(Number(outNum.toPrecision(6)))
          : "0.00";

      return {
        estimatedReceive: estReceive,
        priceImpact: Number(impact.toFixed(2)),
        effectiveSlippage: finalSlippage,
        exchangeRate: rate,
        minimumReceived: minOut,
        minOutUnits: minOutStr,
        routePath: pathSymbols,
        routeType: "PancakeSwap V2" as const,
        isRateLimited: isAggregatorRateLimited,
      };
    },
    enabled: isEnabled && Boolean(parseFloat(debouncedSellAmount) > 0),
    staleTime: 60_000,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    retry: false,
  });

  return {
    estimatedReceive: data?.estimatedReceive ?? "",
    priceImpact: data?.priceImpact ?? 0,
    effectiveSlippage:
      data?.effectiveSlippage ??
      (isAutoSlippage
        ? STABLECOIN_SYMBOLS.has(sellToken.symbol.toUpperCase()) &&
          STABLECOIN_SYMBOLS.has(buyToken.symbol.toUpperCase())
          ? 0.1
          : Math.max(
                sellToken.sellTax || 0,
                buyToken.buyTax || 0,
                buyToken.sellTax || 0,
              ) > 0
            ? Math.ceil(
                Math.max(
                  sellToken.sellTax || 0,
                  buyToken.buyTax || 0,
                  buyToken.sellTax || 0,
                ) + 1.0,
              )
            : 1.0
        : slippagePercent),
    exchangeRate: data?.exchangeRate ?? 0,
    minimumReceived: data?.minimumReceived ?? "",
    minOutUnits: data?.minOutUnits,
    routePath: data?.routePath ?? [],
    routeType: data?.routeType ?? "Direct",
    platformFee: data?.platformFee,
    txTo: data?.txTo,
    txData: data?.txData,
    txValue: data?.txValue,
    isLoading:
      (isLoading || isFetching) && Boolean(parseFloat(debouncedSellAmount) > 0),
    isRateLimited: Boolean(data?.isRateLimited),
    error: error ? "Insufficient liquidity for this trade" : null,
    refetchQuote: refetch,
  };
}
