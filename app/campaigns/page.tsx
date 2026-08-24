"use client";
import { useState } from "react";
import Banner from "@/features/campaign/components/campaignsBanner";
import { motion } from "framer-motion";
import CampaignsSection from "@/features/campaign/components/campaigns-section";
import { useCampaigns } from "@/context/campaignsContext";

function Page() {
  const [searchTerm, setSearchTerm] = useState("");
  const { campaigns, loading } = useCampaigns();
  const filteredCampaigns =
    campaigns && campaigns?.length > 0
      ? campaigns.filter((campaign) =>
          `${campaign.coinName} `
            .toLowerCase()
            .includes(searchTerm.toLowerCase()),
        )
      : [];
  // checks if there is an array of campaigns before filtering , else render empty array

  // Exclude the first two campaigns for the main section
  const sortedCampaigns = filteredCampaigns;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="flex w-full items-start flex-col justify-start"
    >
      <Banner
        campaigns={campaigns}
        loading={loading}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
      />
      <CampaignsSection />
    </motion.div>
  );
}

export default Page;
