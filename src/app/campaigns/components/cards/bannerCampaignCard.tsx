"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
// import { getDominantColor } from "@/utils/getDominantColor";
// import { getContrastYIQ } from "@/lib/utils";
// import { useRouter } from "next/navigation";
import Link from "next/link";

type BannerCampaignCardProps = {
  title: string;
  bannerUrl: string;
  id: string;
};

const BannerCampaignCard: React.FC<BannerCampaignCardProps> = ({
  title,
  bannerUrl,
  id,
}) => {
  const ref = useRef(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [retryCount, setRetryCount] = useState(0);
  // const [textColor, setTextColor] = useState("white");
  // const [buttonColor, setButtonColor] = useState("#00C3FE");

  // const router = useRouter();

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
      // const { hex, isDark, isLight } = await getDominantColor(img);
    // const color = isDark ? "white" : isLight ? "black" : "gray";
    // setTextColor(color);

      // setButtonColor(hex);
    };

    if (img.complete) {
      handleColor();
    } else {
      img.addEventListener("load", handleColor);
      return () => img.removeEventListener("load", handleColor);
    }
  }, [bannerSrc]);

   useEffect(() => {
     if (ref.current) {
      //  const bgColor = window.getComputedStyle(ref.current).backgroundColor;
      //  const contrastColor = getContrastYIQ(bgColor);
      //  setTextColor(contrastColor);
     }
   }, []);

  return (
    <Link
      href={`/campaigns/${id}`}
      className="relative w-full block aspect-[39/23] sm:aspect-[762/348] overflow-hidden rounded-[10px]"
    >
      {/* Image */}
      <Image
        ref={imgRef}
        src={bannerSrc}
        alt={`${title} banner`}
        layout="fill"
        objectFit="cover"
        objectPosition="top"
        className="w-full h-full object-cover"
        crossOrigin="anonymous"
        onError={handleBannerError}
      />

      {/* Overlay Content */}
      {/* <div
        className="absolute inset-0 flex flex-col justify-center items-start ml-auto right-2  max-w-80 text-left bg-[#a8a8a84f] backdrop-blur-[2px] rounded-lg h-fit my-auto w-fit py-2 px-2"
        ref={ref}
        style={{ color: "black" }}
      >
        <h2 className="text-base sm:text-xl md:text-3xl font-bold rounded-md">
          {title}
        </h2>
        <button
          className="sm:mt-4 mt-2 px-3 sm:py-3 sm:px-6 py-2 rounded-full transition text-xs sm:text-sm md:text-base"
          style={{
            backgroundColor: buttonColor,
            color: textColor,
          }}
          onClick={()=> router.push(`/campaigns/${id}`)}
        >
          Join Now
        </button>
      </div> */}
    </Link>
  );
};

export default BannerCampaignCard;
