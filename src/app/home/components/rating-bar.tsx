"use client";
import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";

type RatingBarProps = {
  theme?: "green" | "red";
  rating?: number;
  label?: string;
};

export default function RatingBar({
  theme = "red",
  rating,
  label,
}: RatingBarProps) {
  const isReady = typeof rating === "number" && !isNaN(rating);

  if (!isReady) return null;

  const clampedRating = Math.min(100, Math.max(0, rating));
  const formattedRating = parseFloat(clampedRating.toFixed(2));
  const imageOffset = Math.min(98, Math.max(2, clampedRating));

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1 text-[10px] font-semibold text-[#d2f2e7]">
          {label}
        </div>
      )}

      <div className="relative w-full h-4 bg-[#FFFFFF] rounded-full">
        {/* Animated Gradient Fill */}
        <motion.div
          className="absolute top-0 left-0 h-full rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${clampedRating}%` }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
          style={{
            background:
              theme === "green"
                ? "linear-gradient(to right, #F7E436, #05E02B)"
                : "linear-gradient(to right, #FA3C39, #FFA393)",
          }}
        />

        {/* Rating Text */}
        <motion.span
          className={`absolute left-4 top-[40%] -translate-y-1 text-[8px] font-medium ${
            theme === "green" ? "text-[#004A7C]" : ""
          } z-10`}
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          {formattedRating}%
        </motion.span>

        {/* Floating Image */}
        <motion.span
          className="absolute z-50 top-0 -translate-y-2 w-8 h-8"
          initial={{ left: "0%" }}
          animate={{ left: `calc(${imageOffset}% - 24px)` }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
        >
          <Image
            src="/orangecat_head 2.png"
            alt="rating-indicator"
            layout="fill"
            objectFit="contain"
            objectPosition="center"
          />
        </motion.span>

        {/* Remaining Percentage (for green theme) */}
        {theme === "green" && (
          <motion.span
            className="absolute right-4 top-[40%] -translate-y-1 text-[8px] font-medium text-[#004A7C] z-10"
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            {(100 - formattedRating).toFixed(2)}%
          </motion.span>
        )}
      </div>
    </div>
  );
}
