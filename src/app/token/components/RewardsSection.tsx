import React from "react";
import { motion } from "framer-motion";
import CreatorRewardsButton from "./CreatorRewardsButton";
import ReferralRewardsButton from "./ReferralRewardsButton";

interface RewardsSectionProps {
  curveAddress: `0x${string}`;
  tokenCreator: string;
}

export default function RewardsSection({ 
  curveAddress, 
  tokenCreator 
}: RewardsSectionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full"
    >
      <div className="flex max-sm:flex-wrap md:flex-row gap-0 w-full h-full">
        {/* <div className="flex w-full">
          <CreatorRewardsButton
            curveAddress={curveAddress}
            tokenCreator={tokenCreator}
          />
        </div> */}
        {/* <div className="w-px-2 bg-gray-700"></div> */}
        <div className="flex w-full">
          <ReferralRewardsButton
            curveAddress={curveAddress}
          />
        </div>
      </div>
    </motion.div>
  );
}
