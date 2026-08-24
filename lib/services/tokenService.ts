/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { createToken } from "@/lib/api";
import { uploadImageWithRetry } from "@/lib/utils/imageUpload";
import { parseCurveCreatedEvent } from "@/web3/functions/parseCurveEvents";
import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";
import { CurvePayload } from "@/web3/hooks/mr-fud/useCreateCurve";
import { CreateTokenPayload } from "@/lib/api";

export interface FinalTokenPayload {
  name: string;
  ticker: string;
  isAntiGeet: boolean;
  chain: "BSC" | "ETH";
  description: string;
  creatorWallet: string;
  totalSupply: number;
  initialPrice: number;
  hardcap: number;
  image: string;
  contractAddress: `0x${string}`;
  curveAddress: `0x${string}`;
  twitter?: string;
  website?: string;
  telegram?: string;
}

export async function createTokenWithCurve(
  {
    file,
    createCurve,
    toWei,
  }: {
    file: File | string;
    createCurve: (params: CurvePayload) => Promise<`0x${string}`>;
    toWei: (amount: string, decimals?: number) => bigint;
  },
  payload: CreateTokenPayload,
  selectedHardCap: number,
  bnbAmount: string,
): Promise<{
  txHash: `0x${string}`;
  finalPayload: FinalTokenPayload;
  amountInToken: number;
  price: number;
  value: number;
}> {
  const image =
    typeof file === "string" ? file : await uploadImageWithRetry(file);
  if (!image) throw new Error("Image upload failed.");

  const BNBPrice = await getBNBPrice();
  if (!BNBPrice) throw new Error("Failed to fetch BNB price.");

  const txHash = await createCurve({
    name: (payload.name as string) || "My Curve",
    symbol: (payload.ticker as string) || "MYC",
    migrationMcapEth: toWei(String(selectedHardCap || 0.1), 18),
    isAntiFud: (payload.isAntiGeet as boolean) || false,
    minHoldingForReferrer: toWei("1", 18),
    vETH: toWei(
      selectedHardCap === 10
        ? "1"
        : selectedHardCap === 20
          ? "2"
          : selectedHardCap === 0.1
            ? "0.01"
            : "1",
      18,
    ),

    buyOnLaunch: Number(bnbAmount) > 0,
    minTokensOut: toWei(String(Number(bnbAmount) * 1000), 18),
    _referrer: "0x0000000000000000000000000000000000000000",
    ethValue: toWei(bnbAmount, 18),
  });

  const parsedData = await parseCurveCreatedEvent(txHash);
  if (!parsedData) throw new Error("CurveCreated event parsing failed");

  const initialPrice = await fetchTokenPriceInUSD(
    parsedData.curve as `0x${string}`,
    BNBPrice,
  );

  const finalPayload: FinalTokenPayload = {
    name: (payload.name as string) || "My Token",
    ticker: (payload.ticker as string) || "MTK",
    isAntiGeet: parsedData.isAntiFud,
    chain: (payload.chain === "ETH" ? "ETH" : "BSC") as "BSC" | "ETH",
    description: (payload.description as string) || "",
    creatorWallet: (payload.creatorWallet as string) || "",
    totalSupply: Number(parsedData.totalSupply),
    initialPrice: Number(initialPrice),
    hardcap: Number(parsedData.migrationMcapEth),
    image,
    contractAddress: parsedData.token as `0x${string}`,
    curveAddress: parsedData.curve as `0x${string}`,
    twitter: payload.twitter as string,
    website: payload.website as string,
    telegram: payload.telegram as string,
  };

  const response = await createToken(finalPayload);
  if (!response?.success)
    throw new Error(`Backend error: ${response?.error || "Unknown error"}`);

  // Calculate values to return
  const price = Number(initialPrice);
  const value = Number(bnbAmount) * BNBPrice;
  const amountInToken = value / price;

  return { txHash, finalPayload, amountInToken, price, value };
}
