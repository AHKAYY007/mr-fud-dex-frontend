"use client";
import React from "react";
import { useEffect, useState } from "react";
import { formatWalletAddress } from "@/lib/utils";
import Image from "next/image";
import RatingBar from "../rating-bar";
import { copyToClipboard } from "@/lib/utils";
import { formatMarketCap } from "@/lib/utils";
import { formatTimeAgo } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useRipple } from "@/hooks/useRipple";
import SmartImage from "@/components/SmartImage";
import SmartLink from "@/components/SmartLink";
import { useCurveBNBBalance } from "@/web3/hooks/mr-fud/useCurveBNBBalance";
import { useHasGraduated } from "@/web3/hooks/mr-fud/useHasGraduated";
import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";
import { fetchCirculatingSupply } from "@/app/functions/fetchCirculatingSupply";
import { useRaisedEth } from "@/web3/hooks/mr-fud/useRaisedEth";
import { getTokenPrice } from "@/lib/api/price";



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
  volume?: { [key: string]: number }; // e.g., { h24: number }
  liquidity?: {
    usd?: number;
    base?: number;
    quote?: number;
  };
  fdv?: number;
  marketCap?: number;
  // other fields as per schema
}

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
  volume?: { [key: string]: number }; // e.g., { h24: number }
  liquidity?: {
    usd?: number;
    base?: number;
    quote?: number;
  };
  fdv?: number;
  marketCap?: number;
  // other fields as per schema
}

type TokenCardProps = {
  className?: string;
  ticker: string;
  name: string;
  ca: string;
  marketCap?: number; // not used directly anymore
  curveAddress?: string;
  createdBy: string;
  rating?: number;
  image: string;
  percentageGraduated?: number; // optional, not used now
  price: number;
  hardcap: number;
  id: string;
  createdTime: string;
  totalSupply?: number; // Add totalSupply for graduated tokens
};

export default function TokenCard({
  ticker,
  name,
  ca,
  curveAddress,
  hardcap,
  price,
  createdBy,
  image,
  createdTime,
  className,
  totalSupply,
}: TokenCardProps) {
  const ripple = useRipple();

  // Check if token has graduated (migrated to PancakeSwap LP)
  const { hasGraduated, isLoading: loadingGraduated } = useHasGraduated(
    curveAddress as `0x${string}` | undefined
  );

  const [tokenPrice, setTokenPrice] = useState(price); // start with prop price
  const [circulatingSupply, setCirculatingSupply] = useState(0); // Start with 0 for new tokens
  const [isFetchingCurveData, setIsFetchingCurveData] = useState(false);

  const {raisedEth} = useRaisedEth(curveAddress as `0x${string}`);

  // Only fetch curve balance if NOT graduated
  const shouldFetchBalance = hasGraduated === false && curveAddress;
  const curveBalance = useCurveBNBBalance(curveAddress as `0x${string}`);

  useEffect(() => {
    if (loadingGraduated || hasGraduated === null) return;

    const fetchData = async () => {
      if (hasGraduated) {
        // Graduated → try Moralis first, fallback to DexScreener, then backend
        let resolvedPrice = 0;
        
        // Try Moralis first
        const moralisData = await getTokenPrice(ca);
        console.log("Token card - Moralis data fetched:", moralisData);
        
        if (moralisData?.usdPrice && moralisData.usdPrice > 0) {
          resolvedPrice = moralisData.usdPrice;
          console.log("Token card - Using Moralis price:", moralisData.usdPrice);
        } else {
          // Fallback to DexScreener if Moralis fails or returns 0
          console.log("Token card - Moralis failed or returned 0, trying DexScreener...");
          try {
            const response = await fetch(
              `https://api.dexscreener.com/token-pairs/v1/bsc/${ca}`
            );
            const data: DexScreenerPair[] = await response.json();

            if (data && data.length > 0) {
              const pancakePairs = data.filter(
                (p: DexScreenerPair) => p.dexId === "pancakeswap"
              );
              const pair: DexScreenerPair =
                pancakePairs.length > 0 ? pancakePairs[0] : data[0];

              const newPrice = pair.priceUsd ? parseFloat(pair.priceUsd) : 0;
              
              if (newPrice > 0) {
                resolvedPrice = newPrice;
                console.log("Token card - Using DexScreener fallback price:", newPrice);
              }
            }
          } catch (error) {
            console.error("Token card - DexScreener fallback failed:", error);
            resolvedPrice = price; // Final fallback to prop price
          }
        }
        
        // For graduated tokens, use totalSupply like detail page
        setCirculatingSupply(totalSupply || 0);
      } else {
        // Bonding curve → fetch from curve contract
        async function ReadCurvePrice() {
          try {
            setIsFetchingCurveData(true); // start pulsing
            const bnbPrice = await getBNBPrice();
            const nextPrice = await fetchTokenPriceInUSD(
              curveAddress as `0x${string}`,
              bnbPrice
            );
            const circulatingSupplyRes = await fetchCirculatingSupply(
              curveAddress as `0x${string}`
            );

            const numericPrice = Number(nextPrice);
            if (numericPrice > 0) {
              setTokenPrice(numericPrice);
              // Use actual circulating supply from curve contract
              setCirculatingSupply(
                Number(circulatingSupplyRes) > 0
                  ? Number(circulatingSupplyRes)
                  : 0 // Show 0 if no tokens sold yet
              );
            } else {
              setTokenPrice(price); // fallback to prop price
              setCirculatingSupply(0); // Show 0 if price is 0
            }
          } catch (error) {
            console.error("Curve price fetch failed:", error);
            setTokenPrice(price); // Final fallback to prop price
            setCirculatingSupply(0); // Show 0 on error
          } finally {
            setIsFetchingCurveData(false); // stop pulsing
          }
        }
        ReadCurvePrice();
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 120000); // every 2 min
    return () => clearInterval(interval);
  }, [hasGraduated, loadingGraduated, curveAddress, ca]);

  // Calculate progress
  let progress = 0;
  if (hasGraduated === true) {
    progress = 100;
  } else if (hasGraduated === false && hardcap > 0 && raisedEth) {
   progress =
     hardcap > 0 && raisedEth
       ? Math.min((raisedEth / hardcap) * 100, 100)
       : 0;

  }

  const formatSig2 = (price: number | undefined): number => {
    if (!price || price <= 0) return 0;
    return parseFloat(Number(price).toPrecision(2));
  };

  const priceSig2 = formatSig2(tokenPrice);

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
                    {formatMarketCap(priceSig2 * circulatingSupply)}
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
