"use server";

import axios from "axios";

interface TokenPriceResponse {
  tokenAddress: string;
  tokenName: string;
  tokenSymbol: string;
  tokenLogo?: string;
  nativePrice?: {
    value: string;
    decimals: number;
    name: string;
    symbol: string;
  };
  usdPrice: number;
  usdPriceFormatted?: string;
  exchangeAddress?: string;
  exchangeName?: string;
}

export async function getTokenPrice(
  tokenAddress: string,
): Promise<TokenPriceResponse> {
  if (!tokenAddress.startsWith("0x")) {
    throw new Error("Token address must be a valid 0x string");
  }

  const apiKey = process.env.MORALIS_API_KEY;
  if (!apiKey) {
    throw new Error("Missing MORALIS_API_KEY in environment variables");
  }

  const url = `https://deep-index.moralis.io/api/v2.2/erc20/${tokenAddress}/price?chain=bsc`;

  try {
    const response = await axios.get<TokenPriceResponse>(url, {
      headers: {
        accept: "application/json",
        "X-API-Key": apiKey,
      },
    });

    return response.data;
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response) {
      throw new Error(
        `Moralis API error: ${error.response.status} ${error.response.statusText} - ${JSON.stringify(error.response.data)}`,
      );
    }
    throw new Error(`Unexpected error: ${(error as Error).message}`);
  }
}
