"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AiOutlineEye } from "react-icons/ai";
import TokenCard from "@/features/feed/components/cards/token";
import Image from "next/image";
import { useTokenForm } from "../context/TokenFormContext";
import { useCampaignForm } from "../context/campaignFormContext";
import CampaignCard from "@/features/campaign/components/cards/campaignCard";

export default function PreviewModal() {
  const [isOpen, setIsOpen] = useState(false);
  const { campaignPayload } = useCampaignForm();
  const { payload } = useTokenForm();
  const handleOverlayClick = () => setIsOpen(false);
  const handleModalClick = (e: React.MouseEvent<HTMLDivElement>) =>
    e.stopPropagation();
  const today = new Date().toISOString().split("T")[0]; // Format: YYYY-MM-DD

  return (
    <>
      {/* Floating button (optional) */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 bg-green-700 text-white p-3 rounded-full shadow-lg hover:bg-green-800 transition"
        aria-label="Floating Preview Modal"
      >
        <AiOutlineEye size={24} />
      </button>

      {/* Bottom-of-page button */}
      <div className="w-full px-4 py-6 bg-transparent flex justify-center">
        <button
          onClick={() => setIsOpen(true)}
          className="bg-green-700 text-white px-6 py-3 rounded-lg shadow-md hover:bg-green-800 transition"
        >
          Preview Your Launch
        </button>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed inset-0 z-10000 p-4 bg-[#000000b8] flex items-center justify-center"
            onClick={handleOverlayClick}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              onClick={handleModalClick}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="relative z-10 flex flex-col gap-6 items-center bg-[#141414] p-6 sm:p-8 rounded-[18px] max-w-6xl w-full overflow-y-auto max-h-[90vh]"
            >
              {/* Blurred gradients */}
              <div className="absolute -top-32 -right-32 w-72 h-72 rounded-full bg-green-700 opacity-40 blur-2xl pointer-events-none z-0" />
              <div className="absolute -bottom-32 -left-32 w-72 h-72 rounded-full bg-green-700 opacity-40 blur-2xl pointer-events-none z-0" />

              {/* Responsive layout for cards */}
              <div className="w-full flex flex-col lg:flex-row gap-6 items-center justify-center">
                <TokenCard
                  ticker={payload.ticker}
                  name={payload.name}
                  ca={payload.contractAddress}
                  marketCap={0}
                  createdBy={payload.creatorWallet}
                  image={payload.image}
                  id={"88448"}
                  createdTime={today}
                />
                <CampaignCard
                  id="w89eufwinf"
                  title={campaignPayload.campaignTitle}
                  bannerUrl={campaignPayload.campaignBanner}
                  startDate={campaignPayload.startDate}
                  createdDate={today}
                  creator={campaignPayload.creatorWallet}
                  endDate={campaignPayload.endDate}
                  description={campaignPayload.description}
                  twitter={campaignPayload.twitter}
                  website={campaignPayload.website}
                  telegram={campaignPayload.telegram}
                />
              </div>

              {/* Responsive banner preview */}
              <div className="relative w-full aspect-39/23 sm:aspect-762/348 overflow-hidden rounded-[10px]">
                <Image
                  src={campaignPayload.image}
                  alt="Campaign banner"
                  layout="fill"
                  objectFit="cover"
                  objectPosition="top"
                  className="w-full h-full object-cover"
                  crossOrigin="anonymous"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
