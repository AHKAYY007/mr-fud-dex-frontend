"use client";
import { useRouter } from "next/navigation";
import { useTokens } from "@/context/TokensContext";
import toast from "react-hot-toast";
import { useState } from "react";

interface TokenData {
  name: string;
  ticker: string;
  description: string;
  image: string;
  twitter?: string;
  telegram?: string;
  website?: string;
}

export const useLaunchCampaignToken = () => {
  const { tokens } = useTokens();
  const router = useRouter();
  const [isLaunching, setIsLaunching] = useState(false);

  const launchToken = async (campaignTokenData: TokenData) => {
    setIsLaunching(true);

    try {
      const tokenExists = tokens.some(
        (token) =>
          token.name === campaignTokenData.name &&
          token.ticker === campaignTokenData.ticker &&
          token.description === campaignTokenData.description,
      );

      if (!tokenExists) {
        const query = new URLSearchParams({
          name: campaignTokenData.name,
          ticker: campaignTokenData.ticker,
          description: campaignTokenData.description,
          image: campaignTokenData.image,
          telegram: campaignTokenData.telegram || "",
          twitter: campaignTokenData.twitter || "",
          website: campaignTokenData.website || "",
        }).toString();

        router.push(`/create/token?${query}`);
      } else {
        toast.error("Token already launched");
      }
    } catch (error) {
      console.error("Launch error:", error);
      toast.error("Failed to launch token.");
    } finally {
      setIsLaunching(false);
    }
  };

  return { launchToken, isLaunching };
};
