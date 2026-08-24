import React, { useEffect } from "react";
import { motion } from "framer-motion";
import { useAccount } from "wagmi";
import {
  useCreatorRewards,
  useClaimCreatorRewards,
} from "@/web3/hooks/mr-fud/useCreatorRewards";
import { useRipple } from "@/hooks/useRipple";

interface CreatorRewardsButtonProps {
  curveAddress: `0x${string}`;
  tokenCreator: string;
}

export default function CreatorRewardsButton({
  curveAddress,
  tokenCreator,
}: CreatorRewardsButtonProps) {
  const { address } = useAccount();
  const { creatorAddr, pending, isLoading, refetch } =
    useCreatorRewards(curveAddress);
  const { claimCreatorRewards, isPending, isConfirming, isSuccess } =
    useClaimCreatorRewards(curveAddress);
  const ripple = useRipple();

  // Check if connected wallet is the token creator
  const isCreator = address?.toLowerCase() === tokenCreator?.toLowerCase();

  // Refetch data after successful claim
  useEffect(() => {
    if (isSuccess) {
      refetch();
    }
  }, [isSuccess, refetch]);

  // Don't render if no rewards to claim (but show to all users for testing)
  if (pending <= 0) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full"
    >
      <div className="box-bg rounded-l-xl p-6 backdrop-blur-sm h-full">
        <div className="flex flex-col items-center gap-4">
          {/* Rewards Info */}
          <div className="text-center">
            <h3 className="text-white text-lg font-semibold mb-2">
              Creator Rewards {isCreator ? "(Claimable)" : "(View Only)"}
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-[#00C3FE]">
                {pending.toFixed(6)}
              </span>
              <span className="text-white text-sm">BNB</span>
            </div>
          </div>

          {/* Claim Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={(e) => {
              ripple(e);
              if (isCreator) {
                claimCreatorRewards();
              }
            }}
            disabled={isPending || isConfirming || isLoading || !isCreator}
            className={`px-8 py-3 rounded-full font-medium text-sm transition-all w-full ${
              isPending || isConfirming || isLoading || !isCreator
                ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                : "bg-[#00C3FE]"
            }`}
          >
            {isPending || isConfirming ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>Claiming...</span>
              </div>
            ) : isCreator ? (
              "Claim Creator Rewards"
            ) : (
              "View Only - Creator Only"
            )}
          </motion.button>

          {/* Info Text */}
          <p className="text-gray-400 text-xs text-center">
            {isCreator
              ? "You can claim these creator rewards"
              : "Creator rewards view only"}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
