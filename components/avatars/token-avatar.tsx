"use client";
import Image from "next/image";
import { useState } from "react";
type TokenAvatarProps = {
  index: number;
  imageUrl: string;
  ticker: string;
  name: string;
};

const TokenAvatar = ({ index, imageUrl, ticker, name }: TokenAvatarProps) => {
  const [retryCount, setRetryCount] = useState(0);
  const handleError = () => {
    if (retryCount < 5) {
      setTimeout(() => {
        setRetryCount((prev) => prev + 1);
      }, 1000); // Retry after 1 second
    }
  };

  const cacheBuster = retryCount ? `?retry=${retryCount}` : "";
  const fallbackImage = "/mrfud placeholder.jpg";
  const imageSrc = imageUrl
    ? `${imageUrl}${cacheBuster ? (imageUrl.includes("?") ? `&retry=${retryCount}` : cacheBuster) : ""}`
    : fallbackImage;
  const formattedIndex = String(index + 1).padStart(3, "0");

  return (
    <div className="flex items-center space-x-3">
      {/* Index */}
      <div className="text-xl font-normal text-[#87DDFF] w-10 text-center geometric">
        {formattedIndex}
      </div>

      {/* Avatar Container */}
      <div className="relative w-10 h-10 flex items-center justify-center rounded-full">
        {/* Gradient Outer Ring */}
        <div
          className="absolute inset-0 rounded-full p-[2px]"
          style={{
            background: "linear-gradient(to right, #FA3C39, #FFA393)",
          }}
        >
          {/* Black Border Container */}
          <div className="bg-black rounded-full w-full h-full flex items-center justify-center">
            {/* Image Wrapper */}
            <div className="relative w-8 h-8 rounded-full overflow-hidden bg-black">
              <Image
                alt={`${name} image`}
                src={imageSrc}
                layout="fill"
                objectFit="cover"
                objectPosition="center"
                onError={handleError}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Ticker & Name */}
      <div>
        <div className="text-sm font-bold text-white uppercase">{ticker}</div>
        <div className="text-xs text-white/60">{name}</div>
      </div>
    </div>
  );
};

export default TokenAvatar;
