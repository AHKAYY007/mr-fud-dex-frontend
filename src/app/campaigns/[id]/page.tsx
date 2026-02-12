"use client";
import { useParams } from "next/navigation";
import { useCampaigns } from "@/context/campaignsContext";
import { formatWalletAddress } from "@/lib/utils";
import BackButton from "@/components/buttons/backButton";
import { motion } from "framer-motion";
import ProjectStatsCard from "../components/cards/project-stats-card";
import Avatar from "@/components/avaters/avater-circle";
import SmartImage from "@/components/SmartImage";
import { useLaunchCampaignToken } from "@/app/functions/handleScheduledLaunch";
import { useAccount } from "wagmi";


export default function CampaignDetailPage() {
  const { id } = useParams();
  const { campaigns, loading } = useCampaigns();
    const { launchToken, isLaunching } = useLaunchCampaignToken();
  const { address } = useAccount();

  
    

  const campaign = campaigns && campaigns.find((campaign) => campaign._id === id);


  const handleLaunchNow = () => {
    if (!campaign) return;
    const campaignTokenData = {
      name: campaign.coinName!,
      ticker: campaign.ticker!,
      description: campaign.description!,
      image:campaign.image,
      twitter: campaign.twitter,
    website: campaign.website,
    telegram: campaign.telegram,
    };

    launchToken(campaignTokenData);
  };

  if (loading) {
    return (
      <div className="text-center m-auto text-white py-40">
        <div className="flex justify-center items-center h-20">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
        </div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="text-center p-auto min-h-60 m-auto text-red-500 py-10">Campaign not found.</div>
    );
  }

  const now = new Date();
  const start = new Date(campaign.startDate);
  const end = new Date(campaign.endDate);
  const isLive = start < now && now < end;
  const isPast = now > end;
  const isUpcoming = now < start;



    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-4xl mx-auto pt-6 md:pt-10 space-y-6"
      >
        <div className="flex w-full justify-end">
          <BackButton />
        </div>

        <div className="w-full cardbg pb-8 rounded-[28px] relative overflow-hidden">
          {/* Banner */}
          <div className="absolute bg-[#00000094] top-0 left-0 w-full aspect-[39/20] sm:aspect-[39/16] overflow-hidden shadow-lg">
            <SmartImage
              src={`${campaign.campaignBanner}`}
              alt={`${campaign.coinName} banner`}
              layout="fill"
              objectFit="cover"
              objectPosition="top"
              priority
            />
          </div>

          <div className="w-full px-4 md:px-8 lg:px-10 relative mt-[32%]">
            <ProjectStatsCard
              tokenImage={campaign.image}
              tokenName={campaign.coinName}
              // mCap={campaign.marketCap}
              startDate={campaign.startDate}
              endDate={campaign.endDate}
              creatorReward="2.5bnb"
              referalReward="2.5bnb"
              chain={"BSC"}
              isCompleted={isPast}
              isLive={isLive}
              isUpcoming={isUpcoming}
              twitter={campaign.twitter}
              telegram={campaign.telegram}
              website={campaign.website}
            />
            <div className="flex items-center justify-start gap-4">
              <div className="space-y-2 py-4">
                <div>Created by</div>
                <div className="bg-[#004A7C] gap-2 flex w-[140px] items-center justify-start rounded-full px-2.5 py-1.5">
                  <span className="w-full flex">
                    {" "}
                    <Avatar size={29} border borderColor={"#05E02B"} />
                  </span>

                  <span className="text-xs font-semibold w-full">
                    {formatWalletAddress(campaign.creatorWallet)}
                  </span>
                </div>
              </div>

              {(isLive || isPast) && campaign.creatorWallet === address && ( 
                <button className="bg-[#0091CA] rounded-[7px] px-5 py-3 cursor-pointer transition-class flex items-center justify-center hover:opacity-90"
                  onClick={handleLaunchNow}
                >
                  {isLaunching  ? <div className="flex ml-auto justify-end items-center">
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white" />
              </div> : "Launch now"}
                </button>
               )} 
            </div>

            <div className="space-y-2 py-4">
              <h1 className="font-semibold text-lg">Project Description</h1>
              <p className="text-[#FFFFFF] font-normal text-sm whitespace-pre-line">
                {campaign.description}
              </p>
            </div>
            <div className="space-y-2 py-4 font-normal text-sm">
              <h1 className="font-semibold text-lg">Campaign title</h1>
              <div className="text-white">
                <span className="font-semibold">{campaign.campaignTitle}</span>{" "}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    );
}
