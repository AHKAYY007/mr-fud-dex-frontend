"use client";
import React from "react";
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
import { useCurveBNBBalance } from "@/web3/hooks/mr-fud/useCurveBNBBalance";


type BannerTokenCardProps = {
  ticker: string;
  name: string;
  ca: string;
  marketCap: number;
  createdBy: string;
  rating: number;
  image: string;
  id: string;
  createdTime: string;
  position: number;
hardcap:number;
curveAddress:string;
};

export default function BannerTokenCard({
  ticker,
  name,
  ca,
  marketCap,
  createdBy,
  image,
  rating,
  createdTime,
hardcap,
curveAddress,
  position,
}: BannerTokenCardProps) {

  const ripple = useRipple();
const {price:bnbPrice} = useBNBPriceContext();  
const pos = position === 1 ? 2 : position === 2 ? 1 : 3;


const curveBalance = useCurveBNBBalance(curveAddress as `0x${string}`); // ca is the curve address
const progress =
  hardcap > 0 && curveBalance
    ? Math.min((parseFloat(curveBalance) / hardcap) * 100, 100)
    : 0;

  return (
    <div
      className="bg-[#004A7C] text-white border-[2px] border-[#05E02B] rounded-[15px] py-3 sm:pl-3 pl-3 pr-3 shadow-md flex flex-col justify-between h-fit gap-2 w-full relative"
      onClick={ripple}
    >
      {/*  Badge */}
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
          style={{
            backgroundImage: "url('/mrfud placeholder.webp')",
          }}
        >
          <SmartImage
            src={`${image}`}
            alt=""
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
            {formatMarketCap(marketCap)}
          </p>

          <p className="text-xs w-full flex justify-between items-center">
            <span className="font-normal text-[#00C3FE]">Created by:</span>{" "}
            {formatWalletAddress(createdBy)}
          </p>
        </div>
      </div>

      <RatingBar rating={progress || 0} theme={"green"} />
    </div>
  );
}
