"use client"
import { useState } from "react";
import Banner from "./components/campaignsBanner";
import { motion } from "framer-motion";
import CampaignsSection from "./components/campaigns-section";
import { useCampaigns } from "@/context/campaignsContext";


function Page() {
    const [searchTerm, setSearchTerm] = useState("");
  const { campaigns, loading } = useCampaigns();
     const filteredCampaigns = campaigns.filter((campaign) =>
       `${campaign.coinName} `.toLowerCase().includes(searchTerm.toLowerCase())
     );
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="flex w-full items-start flex-col justify-start"
    >
      <Banner campaigns={campaigns} loading={loading} searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
      <CampaignsSection campaigns={filteredCampaigns} loading={loading} />
    </motion.div>
  );
}

export default Page