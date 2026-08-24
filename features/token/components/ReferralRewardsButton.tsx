import React, { useEffect } from "react";
import { motion } from "framer-motion";
import { useAccount } from "wagmi";
import {
  useReferralRewards,
  useClaimReferralRewards,
} from "@/web3/hooks/mr-fud/useReferralRewards";
import { useRipple } from "@/hooks/useRipple";

interface ReferralRewardsButtonProps {
  curveAddress: `0x${string}`;
}

export default function ReferralRewardsButton({
  curveAddress,
}: ReferralRewardsButtonProps) {
  const { address } = useAccount();
  const { referralRewards, isLoading, refetch } =
    useReferralRewards(curveAddress);
  const { claimReferralRewards, isPending, isConfirming, isSuccess } =
    useClaimReferralRewards(curveAddress);
  const ripple = useRipple();

  // Refetch data after successful claim
  useEffect(() => {
    if (isSuccess) {
      refetch();
    }
  }, [isSuccess, refetch]);

  // Don't render if no rewards to claim or not connected
  if (!address || referralRewards <= 0) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.1 }}
      className="w-full"
    >
      <div className="box-bg rounded-r-xl p-6 backdrop-blur-sm h-full">
        <div className="flex flex-col items-center gap-4">
          {/* Rewards Info */}
          <div className="text-center">
            <h3 className="text-white text-lg font-semibold mb-2">
              Referral Rewards Available
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-green-400">
                {referralRewards.toFixed(6)}
              </span>
              <span className="text-gray-400 text-sm">BNB</span>
            </div>
          </div>

          {/* Claim Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={(e) => {
              ripple(e);
              claimReferralRewards();
            }}
            disabled={
              isPending ||
              isConfirming ||
              isLoading ||
              referralRewards <= 0.000001
            }
            className={`px-8 py-3 rounded-full font-medium text-sm transition-all w-full ${
              isPending ||
              isConfirming ||
              isLoading ||
              referralRewards <= 0.000001
                ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                : "bg-green-400"
            }`}
          >
            {isPending || isConfirming ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>Claiming...</span>
              </div>
            ) : (
              "Claim Referral Rewards"
            )}
          </motion.button>

          {/* Info Text */}
          <p className="text-gray-400 text-xs text-center">
            Rewards earned from successful referrals
          </p>
        </div>
      </div>
    </motion.div>
  );
}
