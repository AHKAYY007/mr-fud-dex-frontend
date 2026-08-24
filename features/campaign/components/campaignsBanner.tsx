"use client";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination, Autoplay } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import BannerCampaignCard from "./cards/bannerCampaignCard";
import SearchBar from "./search-bar";
import { Campaign } from "@/types";
import Trafficator from "./traficator";
import Link from "next/link";

interface CampaignBannerProps {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  campaigns: Campaign[];
  loading: boolean;
}

export default function Banner({
  searchTerm,
  setSearchTerm,
  campaigns,
  loading,
}: CampaignBannerProps) {
  const topThree = campaigns && campaigns.slice(0, 2);

  if (!campaigns) {
    return (
      <p className="text-center text-[#87DDFF] py-20 col-span-full">
        No campaigns available.
      </p>
    );
  }

  return (
    <section className="relative py-4 sm:py-8 w-full mt-4 sm:px-4 rounded-[20px] flex flex-col-reverse lg:flex-row items-center justify-between gap-8">
      {/* Text Section (Bottom on mobile, left on desktop) */}
      <div className="flex lg:w-[60%] flex-col items-start justify-center max-w-lg w-full space-y-6">
        <div className="flex items-center justify-start gap-2 sm:gap-4 w-fit">
          <Link
            href={"/create/campaign"}
            className="text-3xl sm:text-4xl 2xl:text-5xl font-bold bg-linear-to-r from-[#F7E436] to-[#05E02B] text-transparent bg-clip-text"
          >
            Schedule Launch
          </Link>
          <Trafficator />
        </div>

        <p className="text-base sm:text-lg 2xl:text-xl text-white">
          History is about to be made! Join the movement, secure your spot, and
          witness the meme coin revolution.
        </p>
        <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
      </div>

      {/* Banner Section (Top on mobile, right on desktop) */}
      <div className="w-full rounded-xl overflow-hidden relative">
        {loading ? (
          <div className="flex justify-center items-center h-full">
            <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
          </div>
        ) : (
          <div className="w-full rounded-[12px] min-h-40 p-[4px] bg-linear-to-r from-[#F7E436] to-[#05E02B]">
            <div className="rounded-[5px] overflow-hidden card-gradient">
              <Swiper
                modules={[Pagination, Autoplay]}
                pagination={{ clickable: true }}
                autoplay={{
                  delay: 4000,
                  disableOnInteraction: false,
                }}
                loop
                spaceBetween={20}
                slidesPerView={1}
                className="w-full"
              >
                {topThree.map((campaign, index) => (
                  <SwiperSlide key={index}>
                    <BannerCampaignCard
                      id={campaign._id}
                      title={campaign.campaignTitle}
                      bannerUrl={campaign.campaignBanner}
                    />
                  </SwiperSlide>
                ))}
              </Swiper>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
