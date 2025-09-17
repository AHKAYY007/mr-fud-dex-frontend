"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { getDominantColor } from "@/utils/getDominantColor";

type BannerCampaignCardProps = {
  title: string;
  bannerUrl: string;
};

const BannerCampaignCard: React.FC<BannerCampaignCardProps> = ({
  title,
  bannerUrl,
}) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [textColor, setTextColor] = useState("white");
  const [buttonColor, setButtonColor] = useState("#00C3FE");

  const handleBannerError = () => {
    if (retryCount < 5) {
      const delay = 1000 * Math.pow(2, retryCount);
      setTimeout(() => {
        setRetryCount((prev) => prev + 1);
      }, delay);
    }
  };

  const cacheBuster = retryCount ? `?retry=${retryCount}` : "";
  const bannerSrc = `${bannerUrl}${cacheBuster}`;

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;

    const handleColor = async () => {
      const { hex, isDark, isLight } = await getDominantColor(img);
    const color = isDark ? "white" : isLight ? "black" : "gray";
    setTextColor(color);

      setButtonColor(hex);
    };

    if (img.complete) {
      handleColor();
    } else {
      img.addEventListener("load", handleColor);
      return () => img.removeEventListener("load", handleColor);
    }
  }, [bannerSrc]);

  return (
    <div className="relative w-full aspect-[39/23] overflow-hidden rounded-xl">
      {/* Image */}
      <Image
        ref={imgRef}
        src={bannerSrc}
        alt={`${title} banner`}
        layout="fill"
        objectFit="cover"
        objectPosition="center"
        className="w-full h-full object-cover"
        crossOrigin="anonymous"
        onError={handleBannerError}
      />

      {/* Overlay Content */}
      <div
        className="absolute inset-0 flex flex-col justify-center items-end pr-6 text-right"
        style={{ color: textColor }}
      >
        <h2 className="text-base sm:text-xl md:text-3xl font-bold px-4 py-2 rounded-md">
          {title}
        </h2>
        <button
          className="sm:mt-4 mt-2 px-3 sm:px-6 py-2 rounded-full transition text-xs sm:text-sm md:text-base"
          style={{
            backgroundColor: buttonColor,
            color: textColor,
          }}
        >
          Join Now
        </button>
      </div>
    </div>
  );
};

export default BannerCampaignCard;
