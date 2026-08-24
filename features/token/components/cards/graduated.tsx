"use client";
import Image from "next/image";
import RatingBar from "@/features/feed/components/rating-bar";
import { useEffect, useState } from "react";
import { useHasGraduated } from "@/web3/hooks/mr-fud/useHasGraduated";
import SmartLink from "@/components/ui/SmartLink";

interface GraduatedCardProps {
  targetAmount?: number | string;
  rating: number | string;
  isGraduated?: boolean;
  notPassedBondingCurve?: boolean;
  curveAddress?: `0x${string}`;
  tokenCa: `0x${string}`;
  graduationData?: {
    isGraduated: boolean;
    percentage: number;
    price: number;
  } | null;
}

export default function GraduatedCard({
  isGraduated: propIsGraduated,
  rating,
  notPassedBondingCurve = false,
  targetAmount,
  curveAddress,
  tokenCa,
  graduationData,
}: GraduatedCardProps) {
  const [hydrated, setHydrated] = useState(false);

  // Only call hook if we have a curveAddress
  const {
    hasGraduated: onChainGraduated,
    isLoading: loadingGraduated,
    error,
  } = useHasGraduated(curveAddress);

  // Use graduation data from props if provided, otherwise use hook data
  const isActuallyGraduated = graduationData
    ? graduationData.isGraduated
    : curveAddress && onChainGraduated !== null
      ? onChainGraduated
      : (propIsGraduated ?? false);

  const displayPercentage = graduationData ? graduationData.percentage : rating;

  const displayPrice = graduationData ? graduationData.price : 0;

  // Show loading only if we're actively checking (i.e., we have curveAddress)
  const showChecking = curveAddress && loadingGraduated;

  useEffect(() => {
    setHydrated(true);
  }, []);

  const numericRating =
    typeof displayPercentage === "string"
      ? parseFloat(displayPercentage)
      : displayPercentage;
  const rawRating = !isNaN(numericRating) ? numericRating : 0;
  const safeRating = Math.min(100, Math.max(0, rawRating));

  // 100% if graduated (on-chain or via props)
  const finalRating = isActuallyGraduated ? 100 : safeRating;

  const dexscreenerUrl = `https://dexscreener.com/bsc/${tokenCa.toLowerCase()}`;

  return (
    <div className="relative w-full max-w-96 rounded-[18px] overflow-hidden shadow-lg text-white p-4 border-2 border-[#923A07] bg-[#291403] flex flex-col items-center justify-center">
      {/* Background & Gradient (unchanged) */}
      <div className="absolute inset-0 z-0 opacity-15">
        <Image
          src="/texture.png"
          alt="Background"
          fill
          style={{ objectFit: "cover" }}
          priority
        />
      </div>
      <div className="absolute top-0 right-0 w-full h-full z-0 pointer-events-none">
        <div
          className="w-full h-full"
          style={{
            background:
              "radial-gradient(circle at top right, rgba(180, 130, 20, 0.4), transparent 70%)",
          }}
        />
      </div>

      {/* Content */}
      <div className="z-10 flex items-center justify-between w-full">
        <div className="flex w-1/2 flex-col">
          <span className="text-[#FFFFFF] font-extralight text-3xl geometric">
            {finalRating > 0 && finalRating.toFixed(0)}%
          </span>

          {isActuallyGraduated && !notPassedBondingCurve ? (
            <>
              <span className="GasoekOne-Regular font-normal text-xl">
                Graduated
              </span>
              <h3 className="text-xs  font-normal">
                This token is now on{" "}
                <SmartLink
                  href={`https://dexscreener.com/bsc/${tokenCa.toLowerCase()}`}
                  className={"text-[#FF3C38] underline"}
                >
                  DEX
                </SmartLink>
              </h3>
            </>
          ) : notPassedBondingCurve ? (
            <>
              <span className="text-[#FFFFFF] font-extralight text-xl GasoekOne-Regular">
                Graduated to dex.
              </span>
              <h3 className="text-xs font-normal">
                This token did not graduate through the{" "}
                <span className="text-[#FF3C38]">bonding curve</span>
              </h3>
            </>
          ) : (
            <>
              <span className="GasoekOne-Regular font-normal text-xl">
                {showChecking ? "Checking..." : "Not graduated"}
              </span>
              <h3 className="text-xs font-normal">
                This token is not yet on{" "}
                <span className="text-[#FF3C38]">DEX</span>
              </h3>
            </>
          )}

          {!notPassedBondingCurve && (
            <div className="text-sm font-bold text-[#E3E3E3]">
              Target:{" "}
              <span className="text-[#FF3C38]">{targetAmount || 20} BNB</span>
            </div>
          )}
        </div>

        <div className="w-24 h-24 relative rounded-md overflow-hidden shrink-0">
          <Image
            src="/cat rocket 1.png"
            alt="Rocket"
            fill
            style={{ objectFit: "cover" }}
          />
        </div>
      </div>

      {/* Rating Bar */}
      <div className="w-full mt-2 pr-4">
        {finalRating > 0 ? (
          <RatingBar rating={finalRating} />
        ) : (
          <div className="h-3.5 animate-pulse w-full bg-[#a0cde8] rounded-full" />
        )}
      </div>
    </div>
  );
}
