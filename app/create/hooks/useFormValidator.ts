"use client";

import { usePathname } from "next/navigation";
import { toast } from "react-hot-toast";
import { useTokenForm } from "@/features/create/context/TokenFormContext";
import { useCampaignForm } from "@/features/create/context/campaignFormContext";
import { useImageContext } from "@/features/create/context/ImageContext";
import { useBannerImageContext } from "@/features/create/context/BannerImageContext";

export function useFormValidator() {
  const pathname = usePathname();
  const { payload } = useTokenForm();
  const { campaignPayload } = useCampaignForm();
  const { file } = useImageContext();
  const { bannerImage } = useBannerImageContext();

  const imageFile = file;

  const validateForm = (): boolean => {
    const missingFields: string[] = [];

    if (pathname.includes("/create/token")) {
      const {
        name,
        ticker,
        description,
        creatorWallet,
        totalSupply,
        initialPrice,
        hardcap,
        curveAddress,
        contractAddress,
      } = payload;

      if (!name) missingFields.push("Token Name");
      if (!ticker) missingFields.push("Ticker");
      if (!description) missingFields.push("Description");
      if (!creatorWallet) missingFields.push("Creator Wallet");
      if (!totalSupply) missingFields.push("Total Supply");
      if (!initialPrice) missingFields.push("Initial Price");
      if (!hardcap) missingFields.push("Hardcap");
      if (!curveAddress) missingFields.push("Curve Address");
      if (!contractAddress) missingFields.push("Contract Address");
      if (!imageFile) missingFields.push("Token Image");
    } else if (pathname.includes("/create/campaign")) {
      const { campaignTitle, startDate, endDate, category } = campaignPayload;

      if (!campaignTitle) missingFields.push("Campaign Title");
      if (!payload.description) missingFields.push("Description");
      if (!startDate) missingFields.push("Start Date");
      if (!endDate) missingFields.push("End Date");
      if (!category) missingFields.push("Category");
      if (!imageFile) missingFields.push("Coin Image");
      if (!bannerImage) missingFields.push("Campaign Banner");
    } else {
      toast.error("Unknown form type");
      return false;
    }

    if (missingFields.length > 0) {
      missingFields.forEach((field) => {
        toast.error(`Please fill out the "${field}" field`);
      });
      return false;
    }

    return true;
  };

  return { validateForm };
}
