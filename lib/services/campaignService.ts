import { createCampaign } from "@/lib/api";
import { uploadImageWithRetry } from "@/lib/utils/imageUpload";
import { CreateTokenPayload } from "@/lib/api";

export interface CampaignPayload {
  coinName: string;
  ticker: string;
  description: string;
  campaignTitle: string;
  campaignBanner: string;
  category: "MEME" | "AI";
  image: string;
  creatorWallet: string;
  startDate: string;
  endDate: string;
  twitter?: string;
  website?: string;
  telegram?: string;
}

export async function createCampaignWithCountdown(
  payload: CreateTokenPayload,
  campaignPayload: CampaignPayload,
  advertFee: string,
  createCountdown: (params: {
    title: string;
    description: string;
    startTime: bigint;
    payableAmount: string;
  }) => Promise<`0x${string}`>,
  file: File | string,
  bannerImage: File | string,
): Promise<{ tx: `0x${string}`; finalPayload: CampaignPayload }> {
  const startTimeBigInt = BigInt(
    Math.floor(new Date(campaignPayload.startDate).getTime() / 1000),
  );

  const tx = await createCountdown({
    title: payload.name,
    description: payload.description,
    startTime: startTimeBigInt,
    payableAmount: advertFee,
  });
  if (!tx) throw new Error("Failed to initiate transaction");

  const campaignBanner =
    typeof bannerImage === "string"
      ? bannerImage
      : await uploadImageWithRetry(bannerImage);
  if (!campaignBanner) throw new Error("Banner upload failed");

  const image =
    typeof file === "string" ? file : await uploadImageWithRetry(file);
  if (!image) throw new Error("Project image upload failed");

  const finalPayload: CampaignPayload = {
    coinName: payload.name,
    ticker: payload.ticker,
    description: payload.description,
    campaignTitle: campaignPayload.campaignTitle,
    campaignBanner,
    category: campaignPayload.category,
    image,
    creatorWallet: payload.creatorWallet,
    startDate: campaignPayload.startDate,
    endDate: campaignPayload.endDate,
    twitter: payload.twitter,
    website: payload.website,
    telegram: payload.telegram,
  };

  const response = await createCampaign(finalPayload);
  if (!response?.success)
    throw new Error(`Backend error: ${response?.error || "Unknown error"}`);

  return { tx, finalPayload };
}
