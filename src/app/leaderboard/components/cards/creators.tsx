"use client";
// import CreatedBy from "../created-by";
// import { formatMarketCap } from "@/lib/utils";
import Image from "next/image";
// import Link from "next/link";
import { useState } from "react";
// import { useTokens } from "@/context/TokensContext";
import { formatWalletAddress } from "@/lib/utils";


// Helper to determine background color based on index
const getGradientColor = (index: number): string => {
  switch (index) {
    case 0:
      return "#19367C";
    case 1:
      return "#410001";
    case 2:
      return "#412100";
    default:
      return "#1a1a23"; 
  }
};

const CreatorsCard = ({
    index,
    imageUrl,
    username,
    earnedPercent,
    joinedAt,
    walletAddress,
    referralCount,
}: {
  index: number;
        imageUrl: string;
        username: string;
        earnedPercent: string;
        joinedAt: string;
        walletAddress: string;
        referralCount: number
  }) => {
    // const { tokens } = useTokens();

    const formattedIndex = String(index + 1).padStart(3, "0");



    const gradientColor = getGradientColor(index);



    const [retryCount, setRetryCount] = useState(0);
    const handleError = () => {
      if (retryCount < 5) {
        setTimeout(() => {
          setRetryCount((prev) => prev + 1);
        }, 1000); // Retry after 1 second
      }
    };

    const cacheBuster = retryCount ? `?retry=${retryCount}` : "";



    // const formattedCap = formatMarketCap(Number(randomMarketCap));

    return (
      <div className="relative py-6 rounded-[14px] bg-[#0A0A0A] shadow-lg min-w-fit text-white w-full max-w-sm md:max-w-lg mx-auto z-10 overflow-hidden">
        {/* bg-[#0A0A0A] */}
        {/* background radial gradient */}
        <div
          className="absolute -top-[20%] -left-[20%] w-full h-full rounded-full blur-xl -z-1"
          style={{
            background: `radial-gradient(circle, ${gradientColor} 0%, transparent 70%)`,
          }}
        ></div>
        <div className="flex items-start justify-between gap-3 pb-3 px-4">
          {/* left section */}
          <div className="flex w-full flex-col items-start justify-start gap-4">
            <div className="text-4xl font-light text-[#ffffff] geometric">
              {formattedIndex}
            </div>

            <div className="flex items-center space-x-4 mb-4">
              <div>
                <span className="text-lg text-[#E3E3E3] font-normal GasoekOne-Regular">
                  {username}
                </span>
                <div className="text-lg font-semibold text-[#A0A0A0]">
                  {formatWalletAddress(walletAddress)}
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center justify-between gap-4 w-full">
              <span className="text-sm flex flex-col items-start justify-start text-[#777777]">
                <span>Referral Count</span>
                <span className="font-semibold text-white text-sm">
                  {referralCount}
                </span>
              </span>
              <span className="text-xs flex flex-col items-start justify-start font-medium text-[#777777]">
                <span> Amount earned</span>
                <span className="font-semibold text-white text-sm">
                  {earnedPercent}
                </span>
              </span>
            </div>
          </div>

          {/* right section (image placeholder) */}
          <div className="flex aspect-square w-[70%] rounded-[10px] bg-[#1a1a23] relative overflow-hidden">
            <Image
              alt=""
              src={`${imageUrl}${cacheBuster}`}
              layout="fill"
              objectPosition="center"
              objectFit="cover"
              onError={handleError}
            />
          </div>
        </div>
        <div className="flex pl-4 sm:hidden items-center justify-between gap-4 w-[80%]">
          <span className="text-sm flex flex-col items-start justify-start text-[#777777]">
            <span>Referral Count</span>
            <span className="font-semibold text-white text-sm">
              {referralCount}
            </span>
          </span>
          <span className="text-xs flex flex-col items-start justify-start font-medium text-[#777777]">
            <span> Amount earned</span>
            <span className="font-semibold text-white text-sm">
              {earnedPercent}
            </span>
          </span>
        </div>
      </div>
    );
  };

export default CreatorsCard;
