"use client";

import React, { useEffect, useState } from "react";
import {
  formatWalletAddress,
  formatMarketCap,
  formatTimeAgo,
  copyToClipboard,
} from "@/lib/utils";
import Image from "next/image";
import RatingBar from "../rating-bar";
import { useRipple } from "@/hooks/useRipple";
import SmartImage from "@/components/SmartImage";
import { useBNBPriceContext } from "@/web3/hooks/BNBPriceContext";

import { useHasGraduated } from "@/web3/hooks/mr-fud/useHasGraduated";
import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { fetchCirculatingSupply } from "@/app/functions/fetchCirculatingSupply";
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
  volume?: Record<string, number>;
  liquidity?: {
    usd?: number;
    base?: number;
    quote?: number;
  };
  fdv?: number;
  marketCap?: number;
}

type BannerTokenCardProps = {
  ticker: string;
  name: string;
  ca: string;
  marketCap?: number;            // ← kept for compatibility (not used)
  createdBy: string;
  rating?: number;
  image: string;
  id: string;
  createdTime: string;
  position: number;
  hardcap: number;
  curveAddress: string;
  price: number;                 // initial/backend price
  totalSupply?: number;          // for graduated tokens
};

export default function BannerTokenCard({
  ticker,
  name,
  ca,
  marketCap,                     // ← received but ignored
  createdBy,
  rating,
  image,
  id,
  createdTime,
  position,
  hardcap,
  curveAddress,
  price: initialPrice,
  totalSupply = 1_000_000_000,
}: BannerTokenCardProps) {
  const ripple = useRipple();
  const bnbContext = useBNBPriceContext();
  const bnbPriceUSD = bnbContext?.price ?? 0; // adjust if property name is different

  const { hasGraduated, isLoading: loadingGraduated } = useHasGraduated(
    curveAddress as `0x${string}`
  );

  const [resolvedPrice, setResolvedPrice] = useState(initialPrice);
  const [circulatingSupply, setCirculatingSupply] = useState<number>(0);
  const [isFetching, setIsFetching] = useState(false);

  const pos = position === 1 ? 2 : position === 2 ? 1 : 3;

  // ────────────────────────────────────────────────
  //  Internal price + market cap calculation (same logic as TokenCard)
  // ────────────────────────────────────────────────
  useEffect(() => {
    if (loadingGraduated || hasGraduated === null) return;

    let isMounted = true;

    const enrich = async () => {
      setIsFetching(true);
      try {
        let newPrice = 0;

        if (hasGraduated || initialPrice > 100_000_000) {
          // 1. Try Moralis
          const moralis = await getTokenPrice(ca);
          if (moralis?.usdPrice && moralis.usdPrice > 0) {
            newPrice = moralis.usdPrice;
          } else {
            // 2. DexScreener fallback
            try {
              const res = await fetch(
                `https://api.dexscreener.com/token-pairs/v1/bsc/${ca}`
              );
              if (!res.ok) throw new Error("DexScreener request failed");

              const pairs: DexScreenerPair[] = await res.json();
              if (pairs?.length > 0) {
                const pair = pairs.find((p) => p.dexId === "pancakeswap") ?? pairs[0];
                const dsPrice = Number(pair.priceUsd ?? 0);
                if (dsPrice > 0) newPrice = dsPrice;
              }
            } catch (dexErr) {
              console.warn("DexScreener fallback failed", dexErr);
            }
          }

          // Final fallback
          if (newPrice <= 0) newPrice = initialPrice;

          if (isMounted) {
            setResolvedPrice(newPrice);
            setCirculatingSupply(totalSupply);
          }
        } else {
          // Bonding curve
          const [priceStr, supplyStr] = await Promise.all([
            fetchTokenPriceInUSD(curveAddress as `0x${string}`, bnbPriceUSD),
            fetchCirculatingSupply(curveAddress as `0x${string}`),
          ]);

          const curvePrice = Number(priceStr);
          const circSupply = Number(supplyStr);

          if (isMounted) {
            setResolvedPrice(
              curvePrice > 0 && Number.isFinite(curvePrice) ? curvePrice : initialPrice
            );
            setCirculatingSupply(circSupply > 0 ? circSupply : 0);
          }
        }
      } catch (err) {
        console.error("BannerTokenCard enrichment failed:", err);
        if (isMounted) {
          setResolvedPrice(initialPrice);
          setCirculatingSupply(0);
        }
      } finally {
        if (isMounted) setIsFetching(false);
      }
    };

    enrich();

    const interval = setInterval(enrich, 120_000); // refresh ~every 2 min
    return () => {
      isMounted = false;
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

  const calculatedMarketCap = resolvedPrice * circulatingSupply;
  const displayMarketCap = formatMarketCap(calculatedMarketCap);

  // Use passed rating or fallback to 0 (you can later replace with real progress logic)
  const progress = rating ?? 0;

  return (
    <div
      className="bg-[#004A7C] text-white border-[2px] border-[#05E02B] rounded-[15px] py-3 sm:pl-3 pl-3 pr-3 shadow-md flex flex-col justify-between h-fit gap-2 w-full relative"
      onClick={ripple}
    >
      {/* Badge */}
      <div className="z-30 absolute -top-6 sm:-top-8 md:-top-10 lg:-top-14 aspect-[98/82] h-8 w-10 sm:h-12 sm:w-14 md:h-14 md:w-16 lg:h-20 lg:w-24 flex items-center justify-center self-center">
        <SmartImage
          src={`/badges/${pos}.png`}
          alt={`Rank ${pos}`}
          layout="fill"
          objectFit="contain"
          objectPosition="center"
          quality={100}
          className="drop-shadow-lg"
          priority
        />
      </div>

      {/* Card Content */}
      <div className="flex flex-col w-full gap-3 items-center justify-start">
        <div
          className="flex w-full h-56 rounded-[10px] bg-[#1a1a234b] relative overflow-hidden aspect-square bg-center bg-contain"
          style={{ backgroundImage: "url('/mrfud placeholder.webp')" }}
        >
          <SmartImage
            src={image}
            alt={name}
            layout="fill"
            objectFit="cover"
            objectPosition="top"
          />
        </div>

        <div className="flex flex-col w-full items-start text-left justify-start gap-0.5">
          <span className="text-sm text-[#E3E3E3] font-normal flex items-center w-full justify-between gap-2">
            <span className="GasoekOne-Regular">${ticker}</span>
            <span className="text-xs overflow-ellipsis w-20 text-[#A2DAEC]">
              {formatTimeAgo(createdTime)}
            </span>
          </span>

          <div className="flex w-full items-center justify-between">
            <h2 className="text-sm text-[#87DDFF] font-semibold">{name}</h2>
            <p className="text-xs text-[#87DDFF] cursor-pointer flex items-center font-medium justify-start gap-2">
              ca:{" "}
              <span className="font-normal text-[#E3E3E3]">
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
          </div>

          <p className="text-sm w-full flex justify-between items-center">
            <span className="font-normal text-[#00C3FE]">Market Cap:</span>{" "}
            <span className={isFetching ? "animate-pulse" : ""}>
              {displayMarketCap}
            </span>
          </p>

          <p className="text-xs w-full flex justify-between items-center">
            <span className="font-normal text-[#00C3FE]">Created by:</span>{" "}
            {formatWalletAddress(createdBy)}
          </p>
        </div>
      </div>

      <RatingBar rating={progress} theme="green" />
    </div>
  );
}