"use client";
import { motion } from "framer-motion";
import { useRipple } from "@/hooks/useRipple";

interface CampaignLoadMoreProps {
  onLoadMore: () => void;
  loading: boolean;
  hasMore: boolean;
  remainingCampaigns?: number;
}

export default function CampaignLoadMore({ 
  onLoadMore, 
  loading, 
  hasMore, 
  remainingCampaigns = 0 
}: CampaignLoadMoreProps) {
  const ripple = useRipple();

  if (!hasMore) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full flex flex-col items-center gap-4 py-8"
    >
      {/* Remaining campaigns info */}
      {remainingCampaigns > 0 && (
        <div className="text-sm text-[#87DDFF] font-medium">
          {remainingCampaigns} more campaigns available
        </div>
      )}

      {/* Load more button */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={(e) => {
          ripple(e);
          if (!loading) {
            onLoadMore();
          }
        }}
        disabled={loading}
        className={`px-8 py-3 rounded-full border transition-all font-medium text-sm ${
          loading
            ? "bg-gray-600 text-gray-400 border-gray-600 cursor-not-allowed"
            : "bg-[#02021399] border-[#494952] text-white hover:bg-white hover:text-black"
        }`}
      >
        {loading ? (
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            Loading...
          </div>
        ) : (
          "Load More Campaigns"
        )}
      </motion.button>

      {/* Loading indicator */}
      {loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-[#87DDFF] text-sm"
        >
          Fetching more amazing campaigns...
        </motion.div>
      )}
    </motion.div>
  );
}
