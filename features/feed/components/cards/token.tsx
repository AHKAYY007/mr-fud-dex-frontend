"use client";
import React from "react";
import { formatWalletAddress } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import RatingBar from "../rating-bar";
import { copyToClipboard } from "@/lib/utils";
import { formatMarketCap } from "@/lib/utils";
import { useState } from "react";
import { formatTimeAgo } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useRipple } from "@/hooks/useRipple";
import useUseRating from "@/lib/data/rating";
import { useTokens } from "@/context/TokensContext";

type TokenCardProps = {
  className?: string;
  ticker: string;
  name: string;
  ca: string;
  marketCap: number;
  createdBy: string;
  rating?: number;
  image: string;
  id: string;
  createdTime: string;
};

export default function TokenCard({
  ticker,
  name,
  ca,
  marketCap,
  createdBy,
  image,
  id,
  createdTime,
  className,
}: TokenCardProps) {
  const rating = useUseRating();
  const { tokens } = useTokens();
  const [retryCount, setRetryCount] = useState(0);
  const handleError = () => {
    if (retryCount < 5) {
      setTimeout(() => {
        setRetryCount((prev) => prev + 1);
      }, 1000); // Retry after 1 second
    }
  };

  const cacheBuster = retryCount ? `?retry=${retryCount}` : "";
  const lastThreeIds = tokens.slice(0, 3).map((token) => token._id);
  const isTopThree = lastThreeIds.includes(id);
  const displayRating = isTopThree ? 100 : rating;

  const ripple = useRipple();

  const fallbackImage = "/mrfud placeholder.jpg";
  const imageSrc = image
    ? `${image}${cacheBuster ? (image.includes("?") ? `&retry=${retryCount}` : cacheBuster) : ""}`
    : fallbackImage;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className={`bg-[#004A7C] text-white rounded-[15px] border border-[#00528A] py-3 sm:pl-3 pl-3 pr-3 shadow-md flex flex-col justify-between h-fit gap-2 w-full ${className}`}
        onClick={ripple}
      >
        <Link
          href={`/feed/${id}`}
          className="flex flex-col w-full gap-3 items-center justify-start"
        >
          <div className="flex w-full h-56 rounded-[10px] bg-[#1a1a236f] relative overflow-hidden aspect-square">
            <Image
              src={imageSrc}
              alt=""
              layout="fill"
              objectFit="cover"
              objectPosition="top"
              onError={handleError}
            />
          </div>

          <div className="flex flex-col w-full items-start text-left justify-start gap-0.5">
            <span className="text-sm text-[#E3E3E3] font-normal flex items-center w-full justify-between gap-2">
              <span className="GasoekOne-Regular">${ticker}</span>
              <span className="text-xs text-ellipsis w-20 text-[#A2DAEC]">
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

            <p className="text-sm w-full flex justify-between items-center">
              <span className="font-normal text-[#00C3FE]">Created by:</span>{" "}
              {formatWalletAddress(createdBy)}
            </p>
          </div>

          <RatingBar rating={displayRating} theme="green" />
        </Link>
      </motion.div>
    </AnimatePresence>
  );
}
