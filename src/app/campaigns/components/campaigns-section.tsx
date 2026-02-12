"use client";
import {  useState, useMemo } from "react";
import CampaignCard from "./cards/campaignCard";
import Image from "next/image";
import { Campaign } from "@/types";
import { useCampaigns } from "@/context/campaignsContext";
import Pagination from "@/components/Pagination";

const tabOptions = [
  { text: "All", image: "/Group.png", active: "/local_fire_department.png" },
  { text: "Live", image: "/Group.png", active: "/local_fire_department.png" },
  {
    text: "Upcoming",
    image: "/Vector-rocket.png",
    active: "/Vector-black.png",
  },
  { text: "Meme", image: "/pet-white.png", active: "/pet.png" },
  { text: "AI ", image: "/magic-star.png", active: "/ai-black.png" },
];

export default function CampaignsSection() {
  const [activeTab, setActiveTab] = useState("All");
  const [localLoading, setLocalLoading] = useState(false);
  const { 
    campaigns, 
    loading, 
    currentPage, 
    totalPages, 
    totalCampaigns, 
    setCurrentPage 
  } = useCampaigns();

  const handleTabClick = (tabText: string) => {
    setLocalLoading(true);
    setActiveTab(tabText);
    setTimeout(() => {
      setLocalLoading(false);
    }, 500);
  };

  // Memoize filtered campaigns for performance
  const processedCampaigns = useMemo(() => {
    if (!campaigns || campaigns.length === 0) return [];

    const today = new Date();

    const filteredCampaigns = campaigns.filter((campaign) => {
      const endDate = new Date(campaign.endDate);
      const startDate = new Date(campaign.startDate);

      switch (activeTab) {
        case "All":
          return true;
        case "Live":
          return startDate < today && today < endDate;
        case "Upcoming":
          return today < startDate;
        case "Meme":
          return campaign.category === "MEME";
        case "AI ":
          return campaign.category === "AI";
        default:
          return true;
      }
    });

    // Remove duplicates
    const seenNames = new Set<string>();
    const seenImages = new Set<string>();

    return filteredCampaigns.filter((campaign) => {
      const name = campaign.campaignTitle.toLowerCase();
      const imageUrl = campaign.image;

      if (seenNames.has(name) || seenImages.has(imageUrl)) {
        return false;
      }

      seenNames.add(name);
      seenImages.add(imageUrl);
      return true;
    });
  }, [campaigns, activeTab]);

    return (
    <section id="campaigns-section" className="w-full py-10 flex flex-col gap-8">
      {/* Tabs Navigation */}
      <div className="w-full flex justify-center lg:justify-between lg:flex-nowrap flex-wrap">
        <div className="flex gap-2 md:gap-4 justify-start sm:justify-center items-center w-full mb-4 lg:mb-0 border-[#F8F8F8] flex-nowrap overflow-x-auto">
          {tabOptions.map((tab) => (
            <button
              key={tab.text}
              onClick={() => handleTabClick(tab.text)}
              className={`px-5 text-xs py-2 rounded-full border transition-class whitespace-nowrap sm:text-sm font-medium bg-[#02021399] border-[#494952] cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === tab.text
                  ? "bg-white text-black"
                  : " text-white hover:bg-white hover:text-black"
              }`}
            >
              <span className="relative w-4 h-4 flex-shrink-0">
                <Image
                  src={activeTab === tab.text ? tab.active : tab.image}
                  alt={`${tab.text} icon`}
                  fill
                  className="object-contain"
                />
              </span>
              {tab.text}
            </button>
          ))}
        </div>
      </div>

      {/* Campaign Cards Grid */}
      {localLoading || loading ? (
        <div className="flex justify-center items-center h-40">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
        </div>
      ) : processedCampaigns.length === 0 ? (
        <p className="text-center text-[#87DDFF] col-span-full py-20">
          No campaigns available.
        </p>
      ) : (
        <>
          <div className="grid w-full gap-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {processedCampaigns.map((campaign) => (
              <CampaignCard
                id={campaign._id}
                key={campaign._id}
                title={campaign.campaignTitle}
                bannerUrl={campaign.campaignBanner}
                startDate={campaign.startDate}
                createdDate={campaign.createdAt}
                creator={campaign.creatorWallet}
                endDate={campaign.endDate}
                description={campaign.description}
                twitter={campaign.twitter}
                website={campaign.website}
                telegram={campaign.telegram}
              />
            ))}
          </div>
          
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalTokens={totalCampaigns}
            onPageChange={setCurrentPage}
            loading={loading}
            tokensPerPage={20}
            sectionId="campaigns-section"
          />
        </>
      )}
    </section>
  );
}
