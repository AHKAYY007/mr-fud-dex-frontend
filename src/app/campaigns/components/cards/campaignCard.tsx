"use client";
import Image from "next/image";
import { formatTimeAgo } from "@/lib/utils";
import { formatWalletAddress } from "@/lib/utils";
import { useRouter } from "next/navigation";
import SocialLinks from "../socialLinks";
import { useRipple } from "@/hooks/useRipple";
import { useState } from "react";
type CampaignCardProps = {
  title: string;
  bannerUrl: string;
  startDate: string;
  endDate: string;
  createdDate: string;
  creator: string;
  id: string;
  description?: string;
  twitter?: string;
  website?: string;
  telegram?: string;
};

const CampaignCard: React.FC<CampaignCardProps> = ({
  title,
  bannerUrl,
  startDate,
  endDate,
  createdDate,
  creator,
  id,
  twitter,
  website,
  telegram,
  description = "",
}) => {
  const [retryCount, setRetryCount] = useState(0);

const handleBannerError = () => {
  if (retryCount < 5) {
    setTimeout(() => {
      setRetryCount((prev) => prev + 1);
    }, 1000); // Retry after 1 second
  }
};

const cacheBuster = retryCount ? `?retry=${retryCount}` : "";
  const bannerSrc = `${bannerUrl}${cacheBuster}`;
  
  const now = new Date();
  const start = new Date(startDate);
  const end = new Date(endDate);
  const isLive = start < now && now < end;
  const isPast = now > end;
  const isUpcoming = now < start;

  const formattedStart = start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  const formattedEnd = end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  const formattedRange = `${formattedStart} – ${formattedEnd}`;
  const ripple = useRipple();
  const router = useRouter();
  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    ripple(e);
    router.push(`/campaigns/${id}`);
  }
  return (
    <div
      className="group cursor-pointer relative cardonebg border mx-auto border-[#05E02B] rounded-[12px] h-full overflow-hidden shadow-md w-full max-w-96 pb-3"
      onClick={handleClick}
    >
      {/* Hover Overlay */}
      <div className="absolute max-sm:hidden inset-0 bg-gradient-to-r from-[#F7E436] to-[#05E02B] text-white p-[4px] z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-center items-center text-center">
        <div className="absolute inset-[2px] cardbg text-white p-4 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex rounded-[12px] flex-col justify-center items-center text-center">
          <h3 className="text-xl font-bold mb-2 line-clamp-1">{title}</h3>
          <p className="text-sm mb-4">{title}</p>
          <div className="text-xs space-y-1">
            <p className="line-clamp-4 text-xs">{description || ""}</p>
            <SocialLinks
              twitter={twitter}
              website={website}
              telegram={telegram}
            />
            <button className="px-4 py-3 w-full rounded-full bg-[#00C3FE]">
              View more
            </button>
          </div>
        </div>
      </div>
      {/* Banner Image */}
      {/* [315/199]{" "} */}

      <div className="aspect-[39/23] bg-[#00000094] w-full relative z-10">
        <Image
          src={bannerSrc}
          alt={`${title} banner`}
          layout="fill"
          objectFit="cover"
          objectPosition="top-left"
          className="rounded-t-[15px]"
          onError={handleBannerError}
        />

        {/* Top Overlay */}
        <div className="absolute top-0 left-0 w-full flex justify-between gap-4 items-start text-white text-[10px] font-medium z-10">
          <span className="bg-[#ffffffb4] text-black px-2 py-1 rounded-br-md">
            {formattedRange}
          </span>
          {isLive && (
            <span
              className={`font-extralight rounded-bl-md px-2 py-1 bg-[#b20808ba] shadow-[0_0_8px_#E00505]
            `}
            >
              Live
            </span>
          )}
          {isPast && (
            <span
              className={`font-extralight rounded-bl-md px-2 py-1 bg-[#0bdb2e] shadow-[0_0_8px_#05E02B]
            `}
            >
              Complete
            </span>
          )}
          {isUpcoming && (
            <span
              className={`font-extralight rounded-bl-md px-2 py-1 bg-[#d0740bb6] shadow-[0_0_8px_#FF8E16C4]
            `}
            >
              Upcoming
            </span>
          )}
          {/* "" */}
        </div>
      </div>
      {/* Content */}
      <div className="px-4 pt-3 space-y-2 text-[#F8F8F8] z-10">
        <h3 className="text-lg font-bold text-[#000000] line-clamp-2">
          {title}
        </h3>

        <div className="flex justify-between text-sm">
          <span>{formatTimeAgo(createdDate)}</span>
          <span>By: {formatWalletAddress(creator)}</span>
        </div>
      </div>
    </div>
  );
};

export default CampaignCard;
