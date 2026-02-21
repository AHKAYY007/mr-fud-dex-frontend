"use client";

import React, { useEffect, useState, useMemo } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";

import {
  formatWalletAddress,
  formatMarketCap,
  formatTimeAgo,
  copyToClipboard,
} from "@/lib/utils";
import RatingBar from "../rating-bar";


import SmartImage from "@/components/SmartImage";
import SmartLink from "@/components/SmartLink";
import { useRipple } from "@/hooks/useRipple";


import { useHasGraduated } from "@/web3/hooks/mr-fud/useHasGraduated";


import { useRaisedEth } from "@/web3/hooks/mr-fud/useRaisedEth";
import { useBNBPriceContext } from "@/web3/hooks/BNBPriceContext";

import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { fetchCirculatingSupplyClient } from "@/web3/functions/fetchCirculatingSupplyClient";
import { getTokenPrice } from "@/lib/api/price";
import { getLiveDEXPrice } from "@/web3/functions/getLiveDEXPrice";

interface DexScreenerPair {
  chainId: string;
  dexId: string;
  pairAddress: string;
  baseToken: {
    address: string;
    name: string;
    symbol: string;
  };
  quoteToken: {
    address: string;
    name: string;
    symbol: string;
  };
  priceNative?: string;
  priceUsd?: string;
  volume?: Record<string, number>;
  liquidity?: {
    usd?: number;
    base?: number;
    quote?: number;
  };
  fdv?: number;
  marketCap?: number;
}

type TokenCardProps = {
  className?: string;
  ticker: string;
  name: string;
  ca: string;
  curveAddress: string;
  createdBy: string;
  rating?: number;
  percentageGraduated?: number;   // accepted but not used
  marketCap?: number;             // accepted but not used
  image: string;
  createdTime: string;
  price: number;
  hardcap: number;
  totalSupply?: number;
  id: string;
};

export default function TokenCard({
  className,
  ticker,
  name,
  ca,
  curveAddress,
  createdBy,
  image,
  createdTime,
  price: initialPrice,
  hardcap,
  totalSupply = 1_000_000_000,
  percentageGraduated,           // ignored
  marketCap,                     // ignored
  rating,                        // ignored
                        // ignored
}: TokenCardProps) {
  const ripple = useRipple();

  const bnbContext = useBNBPriceContext();
  const bnbPriceUSD = bnbContext?.price ?? 0;


  const { hasGraduated, isLoading: loadingGraduated } = useHasGraduated(
    curveAddress as `0x${string}`
  );

  const { raisedEth = 0 } = useRaisedEth(curveAddress as `0x${string}`);

  const [resolvedPrice, setResolvedPrice] = useState(initialPrice);
  const [circulatingSupply, setCirculatingSupply] = useState<number>(0);

  const [isFetchingCurveData, setIsFetchingCurveData] = useState(false);
  const [error, setError] = useState<string | null>(null);


  useEffect(() => {
    if (loadingGraduated || hasGraduated === null) return;

    let isCurrent = true;

    const fetchEnrichedData = async () => {
      try {
        setError(null);

        // Always try bonding curve logic first for all tokens
        setIsFetchingCurveData(true);

        const [priceStr, supplyStr] = await Promise.all([
          fetchTokenPriceInUSD(curveAddress as `0x${string}`, bnbPriceUSD),
          fetchCirculatingSupplyClient(curveAddress as `0x${string}`),
        ]);

        const curvePrice = Number(priceStr);
        const circSupply = Number(supplyStr);

        let finalPrice = initialPrice;
        let finalSupply = 0;

        // Use bonding curve data if valid
        if (curvePrice > 0 && Number.isFinite(curvePrice)) {
          finalPrice = curvePrice;
        }
        if (circSupply > 0) {
          finalSupply = circSupply;
        }

        // If bonding curve failed and token is graduated or has high initial price, try external sources
        if ((hasGraduated || initialPrice > 100_000_000) && (finalPrice === initialPrice || finalSupply === 0)) {
          let externalPrice = 0;

          if (hasGraduated) {
            // For graduated tokens, try live DEX price first (same as server-side logic)
            const dexPriceData = await getLiveDEXPrice(curveAddress as `0x${string}`, bnbPriceUSD);
            if (dexPriceData) {
              externalPrice = dexPriceData.priceUSD; // Use USD price directly
              console.log("✅ TokenCard using live DEX price:", dexPriceData.priceUSD, "USD");
              
              // Calculate market cap using our own methodology (like DexScreener does)
              try {
                const supplyStr = await fetchCirculatingSupplyClient(curveAddress as `0x${string}`);
                const supply = 1_000_000_000;;
                if (supply > 0) {
                  finalSupply = supply;
                  console.log("TokenCard using circulating supply with DEX price:", {
                    price: externalPrice,
                    supply: supply,
                    marketCap: externalPrice * supply,
                    calculation: `${externalPrice} * ${supply} = ${externalPrice * supply}`
                  });
                } else {
                  finalSupply = totalSupply;
                  console.log("TokenCard using total supply with DEX price (circulating supply was 0):", {
                    price: externalPrice,
                    totalSupply: totalSupply,
                    marketCap: externalPrice * totalSupply,
                    calculation: `${externalPrice} * ${totalSupply} = ${externalPrice * totalSupply}`
                  });
                }
              } catch (supplyError) {
                console.error("TokenCard supply fetch failed:", supplyError);
                finalSupply = totalSupply;
                console.log("TokenCard fallback using total supply:", totalSupply);
              }
            } else {
              console.log("⚠️ TokenCard live DEX price failed, trying external APIs...");
            }
          }

          // If live DEX price failed or not graduated, try Moralis
          if (externalPrice === 0) {
            const moralis = await getTokenPrice(ca);
            if (moralis?.usdPrice && moralis.usdPrice > 0) {
              externalPrice = moralis.usdPrice;
              console.log("TokenCard using Moralis price:", moralis.usdPrice);
            } else {
              // Fallback to DexScreener
              try {
                const res = await fetch(`https://api.dexscreener.com/token-pairs/v1/bsc/${ca}`);
                if (!res.ok) throw new Error("DexScreener fetch failed");

                const pairs: DexScreenerPair[] = await res.json();

                if (pairs?.length > 0) {
                  const pancake = pairs.find((p) => p.dexId === "pancakeswap") ?? pairs[0];
                  const dsPrice = Number(pancake.priceUsd ?? 0);
                  if (dsPrice > 0) {
                    externalPrice = dsPrice;
                    console.log("TokenCard using DexScreener price:", dsPrice);
                  }
                }
              } catch (dexErr) {
                console.warn("TokenCard DexScreener fallback failed", dexErr);
              }
            }
          }

          // For graduated tokens: use external price if available, otherwise use backend price
          if (hasGraduated) {
            finalPrice = externalPrice > 0 ? externalPrice : initialPrice;
            // For graduated tokens, try to get market cap from DexScreener first
            if (externalPrice > 0) {
              // We have external price, try to get market cap from DexScreener
              try {
                const res = await fetch(`https://api.dexscreener.com/token-pairs/v1/bsc/${ca}`);
                if (res.ok) {
                  const pairs: DexScreenerPair[] = await res.json();
                  if (pairs?.length > 0) {
                    const pancake = pairs.find((p) => p.dexId === "pancakeswap") ?? pairs[0];
                    if (pancake.marketCap && pancake.marketCap > 0) {
                      // Use DexScreener market cap directly
                      const calculatedSupply = pancake.marketCap / finalPrice;
                      finalSupply = calculatedSupply;
                      console.log("Graduated token - using DexScreener market cap:", pancake.marketCap, "calculated supply:", calculatedSupply);
                    } else {
                      finalSupply = totalSupply;
                      console.log("Graduated token - DexScreener market cap not available, using total supply:", totalSupply);
                    }
                  } else {
                    finalSupply = totalSupply;
                    console.log("Graduated token - no DexScreener pairs, using total supply:", totalSupply);
                  }
                } else {
                  finalSupply = totalSupply;
                  console.log("Graduated token - DexScreener fetch failed, using total supply:", totalSupply);
                }
              } catch (dexError) {
                console.error("DexScreener market cap fetch failed:", dexError);
                finalSupply = totalSupply;
              }
            } else {
              // No external price, use total supply as fallback
              finalSupply = totalSupply;
              console.log("Graduated token - no external price, using total supply:", totalSupply);
            }
          } else {
            // Non-graduated tokens: use external price if bonding curve failed
            if (externalPrice > 0 && finalPrice === initialPrice && Number.isFinite(externalPrice)) {
              finalPrice = externalPrice;
            }
            // Use total supply if circulating supply is 0 for graduated tokens
            if (finalSupply === 0) {
              finalSupply = totalSupply;
            }
          }
        }

        if (isCurrent) {
          setResolvedPrice(finalPrice);
          setCirculatingSupply(finalSupply);
        }
      } catch (err) {
        console.error("TokenCard data fetch failed:", err);
        if (isCurrent) {
          // Don't set error for graduated tokens - use fallback calculation
          if (hasGraduated) {
            // For graduated tokens, use backend price and try to get supply
            setResolvedPrice(initialPrice);
            try {
              const supplyStr = await fetchCirculatingSupplyClient(curveAddress as `0x${string}`);
              const supply = Number(supplyStr);
              if (supply > 0) {
                setCirculatingSupply(supply);
                console.log("Graduated token fallback - using bonding curve supply:", supply);
              } else {
                setCirculatingSupply(totalSupply);
                console.log("Graduated token fallback - using total supply:", totalSupply);
              }
            } catch (supplyError) {
              console.error("Supply fallback failed:", supplyError);
              setCirculatingSupply(totalSupply);
            }
          } else {
            setError("Failed to load live price");
            setResolvedPrice(initialPrice);
            setCirculatingSupply(0);
          }
        }
      } finally {
        if (isCurrent) {
          setIsFetchingCurveData(false);
        }
      }
    };

    fetchEnrichedData();

    const interval = setInterval(fetchEnrichedData, 120_000);
    return () => {
      isCurrent = false;
      clearInterval(interval);
    };
  }, [
    hasGraduated,
    loadingGraduated,
    curveAddress,
    ca,
    initialPrice,
    totalSupply,
    bnbPriceUSD,
  ]);
 



  const marketCapValue = resolvedPrice * circulatingSupply;
  const displayMarketCap = formatMarketCap(marketCapValue);
  const progress = useMemo(() => {
    if (hasGraduated) return 100;
    if (hardcap > 0) {
      return Math.min((raisedEth / hardcap) * 100, 100);
    }
    return 0;
  }, [hasGraduated, raisedEth, hardcap]);



  return (
    <AnimatePresence>
      <SmartLink href={`/token/${ca}`}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.4 }}
          className={`cursor-pointer ${className}`}
        >
          <div
            className="bg-[#004A7C] text-white rounded-[15px] py-3 sm:pl-3 pl-3 pr-3 sm:pr-6 shadow-md flex flex-col justify-between gap-2 w-full h-full relative overflow-hidden"
            onClick={ripple}
          >
            {/* Header */}
            <div className="flex w-full gap-3 items-center justify-start">
              {/* Image */}
              <div
                className="flex aspect-square w-full rounded-[10px] bg-[#1a1a234b] relative overflow-hidden bg-center bg-contain"
                style={{
                  backgroundImage: "url('/mrfud placeholder.webp')",
                }}
              >
                <SmartImage
                  src={image}
                  alt={name}
                  layout="fill"
                  objectFit="cover"
                  objectPosition="center"
                />
              </div>

              <div className="flex flex-col w-full items-start text-left justify-start gap-1">
                <span className="text-lg text-[#E3E3E3] font-normal flex items-center w-full justify-between gap-2">
                  <span className="GasoekOne-Regular w-[80px] overflow-hidden text-ellipsis whitespace-nowrap block">
                    ${ticker.toLowerCase()}
                  </span>

                  <span className="text-xs overflow-ellipsis w-20 text-[#A2DAEC]">
                    {formatTimeAgo(createdTime)}
                  </span>
                </span>

                <h2 className="text-base text-[#A2DAEC] capitalize font-semibold">
                  {name}
                </h2>

                <p className="text-base text-[#A2DAEC] cursor-pointer flex items-center font-medium justify-start gap-2">
                  ca:{" "}
                  <span className="font-normal text-[#E3E3E3] text-sm">
                    {formatWalletAddress(ca)}
                  </span>
                  <span
                    className="relative h-4 w-4 flex items-center justify-center"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      copyToClipboard(ca);
                    }}
                  >
                    <Image
                      src="/copy.png"
                      alt="copy"
                      layout="fill"
                      objectFit="contain"
                      objectPosition="center"
                    />
                  </span>
                </p>

                {/* Market Cap */}
                <p className="text-sm w-full flex justify-between items-center">
                  <span className="font-normal text-[#00C3FE]">
                    Market Cap:
                  </span>{" "}
                  <span
                    className={
                      isFetchingCurveData && !hasGraduated ? "animate-pulse" : ""
                    }
                  >
                    
                    {error ? "—" : displayMarketCap}
                  </span>
                </p>

                <p className="text-sm w-full flex justify-between items-center">
                  <span className="font-normal text-[#00C3FE]">
                    Created by:
                  </span>{" "}
                  {formatWalletAddress(createdBy)}
                </p>
              </div>
            </div>

            {/* Rating Bar */}
            <RatingBar rating={progress} theme="green" />
          </div>
        </motion.div>
      </SmartLink>
    </AnimatePresence>
  );
}