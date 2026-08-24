import React, { useEffect } from "react";
import { motion } from "framer-motion";
import { useAccount } from "wagmi";
import { useRipple } from "@/hooks/useRipple";
import {
  useCreatorRewards,
  useClaimCreatorRewards,
} from "@/web3/hooks/mr-fud/useCreatorRewards";
import {
  useReferralRewards,
  useClaimReferralRewards,
} from "@/web3/hooks/mr-fud/useReferralRewards";

interface TokenSpecificRewardsProps {
  curveAddress: `0x${string}`;
  tokenCreator: string;
  tokenName: string;
  className?: string;
}

export default function TokenSpecificRewards({
  curveAddress,
  tokenCreator,
  tokenName,
  className = "",
}: TokenSpecificRewardsProps) {
  const { address } = useAccount();
  const { creatorAddr, pending, isLoading, refetch } =
    useCreatorRewards(curveAddress);
  const { claimCreatorRewards, isPending, isConfirming, isSuccess } =
    useClaimCreatorRewards(curveAddress);
  const {
    referralRewards,
    isLoading: refLoading,
    refetch: refRefetch,
  } = useReferralRewards(curveAddress);
  const {
    claimReferralRewards,
    isPending: refIsPending,
    isConfirming: refIsConfirming,
    isSuccess: refIsSuccess,
  } = useClaimReferralRewards(curveAddress);
  const ripple = useRipple();

  // Check if connected wallet is token creator
  const isCreator = address?.toLowerCase() === tokenCreator?.toLowerCase();

  // Refetch data after successful claim
  useEffect(() => {
    if (isSuccess) {
      refetch();
    }
    if (refIsSuccess) {
      refRefetch();
    }
  }, [isSuccess, refetch, refIsSuccess, refRefetch]);

  // Don't render if no rewards to claim
  const hasCreatorRewards = pending > 0.00001;
  const hasReferralRewards = referralRewards > 0.00001;

  if (!hasCreatorRewards && !hasReferralRewards) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`w-full ${className}`}
    >
      <div className="bg-[#013253] rounded-lg p-4">
        <h4 className="text-white text-sm font-medium mb-3">
          {tokenName} - Available Rewards
        </h4>

        <div className="space-y-3">
          {/* Creator Rewards */}
          {hasCreatorRewards && (
            <div className="bg-[#004A7C] rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <h5 className="text-white text-xs font-medium">
                  Creator Rewards {isCreator ? "(Claimable)" : "(View Only)"}
                </h5>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-[#00C3FE]">
                    {pending.toFixed(6)}
                  </span>
                  <span className="text-gray-400 text-xs">BNB</span>
                </div>
              </div>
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
                className={`px-3 py-2 rounded-full font-medium text-xs transition-all w-full ${
                  isPending || isConfirming || isLoading || !isCreator
                    ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                    : "bg-[#00C3FE]"
                }`}
              >
                {isPending || isConfirming ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>Claiming...</span>
                  </div>
                ) : isCreator ? (
                  "Claim Creator Rewards"
                ) : (
                  "View Only - Creator Only"
                )}
              </motion.button>
            </div>
          )}

          {/* Referral Rewards */}
          {hasReferralRewards && (
            <div className="bg-[#004A7C] rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <h5 className="text-white text-xs font-medium">
                  Referral Rewards Available
                </h5>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-green-400">
                    {referralRewards.toFixed(6)}
                  </span>
                  <span className="text-gray-400 text-xs">BNB</span>
                </div>
              </div>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={(e) => {
                  ripple(e);
                  claimReferralRewards();
                }}
                disabled={refIsPending || refIsConfirming || refLoading}
                className={`px-3 py-2 rounded-full font-medium text-xs transition-all w-full ${
                  refIsPending || refIsConfirming || refLoading
                    ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                    : "bg-green-400"
                }`}
              >
                {refIsPending || refIsConfirming ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>Claiming...</span>
                  </div>
                ) : (
                  "Claim Referral Rewards"
                )}
              </motion.button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
