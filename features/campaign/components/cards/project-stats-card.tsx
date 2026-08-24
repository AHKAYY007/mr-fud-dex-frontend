"use client";
import { LabelValuePair } from "../labelValuePair";
import Bar from "../bar";
import { formatMarketCap } from "@/lib/utils";
import ProjectProfileCard from "./project-card";
import { formatDateMMDDYYYY } from "@/lib/utils";
import SocialLinks from "../socialLinks";
interface TokenStatsProps {
  mCap?: number | string;
  tokenName: string;
  startDate: string;
  endDate: string;
  tokenImage: string;
  tokenId?: string;
  creatorReward?: string;
  referalReward?: string;
  isCompleted: boolean;
  isUpcoming: boolean;
  isLive: boolean;
  chain: "BSC" | "ETH";
  twitter?: string;
  website?: string;
  telegram?: string;
}

export default function ProjectStatsCard({
  mCap,
  creatorReward,
  referalReward,
  tokenImage,
  tokenName,
  isCompleted,
  isLive,
  isUpcoming,
  twitter,
  website,
  telegram,
  startDate,
  endDate,
  chain,
}: TokenStatsProps) {
  return (
    <div className="sm:px-3 flex w-full justify-center lg:justify-start items-end gap-3 text-white flex-wrap lg:flex-nowrap">
      <ProjectProfileCard imageUrl={tokenImage} />
      {/* Stats */}
      <div className="flex sm:px-3 items-center justify-center lg:justify-start w-full flex-wrap-reverse">
        <div className="flex h-full flex-nowrap items-center gap-3 sm:gap-4 w-full justify-center lg:justify-start">
          {mCap && (
            <LabelValuePair label="Mcap" value={formatMarketCap(mCap)} />
          )}

          {creatorReward && referalReward && (
            <>
              {" "}
              <Bar />
              <LabelValuePair label="Creator reward" value="0 BNB" />
              <Bar />
              <LabelValuePair label="Referral" value="0 BNB" />
            </>
          )}
          {chain && (
            <>
              <Bar />
              <LabelValuePair label="chain" value={chain} />
            </>
          )}
        </div>

        <div className="flex items-center justify-center gap-3 mt-4 mb-2">
          <span className="font-semibold capitalize text-lg">{tokenName}</span>
          {isCompleted && (
            <span className="bg-[#0BDB2E] shadow-[0_0_8px_#05E02B] px-3 py-2 rounded-md">
              Complete
            </span>
          )}
          {isUpcoming && (
            <span className="bg-[#D0740B] shadow-[0_0_8px_#FF8E16C4] px-3 py-2 rounded-md">
              Upcoming
            </span>
          )}
          {isLive && (
            <span className="bg-[#b20808f4] shadow-[0_0_8px_#FF8E16C4] px-3 py-2 rounded-md">
              Live
            </span>
          )}
        </div>
      </div>

      <div className="flex justify-self-end gap-4 justify-center lg:justify-start flex-wrap">
        <div className="bg-[#004A7C] font-normal  w-52 text-xs rounded-[7px] p-2.5 text-center">
          {formatDateMMDDYYYY(startDate)} - {formatDateMMDDYYYY(endDate)}
        </div>
        <SocialLinks twitter={twitter} website={website} telegram={telegram} />
      </div>
    </div>
  );
}
