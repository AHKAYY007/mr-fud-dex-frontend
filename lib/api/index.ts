"use server";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */

import axios from "axios";
import { env } from "@/lib/env";

const BACKEND_URL = env.BACKEND_URL.replace(/\/+$/, "");

export interface CreateTokenPayload {
  name: string;
  ticker: string;
  isAntiGeet: boolean;
  chain: "BSC" | "ETH";
  description: string;
  creatorWallet: string;
  curveAddress: string;
  totalSupply: number;
  initialPrice: number;
  hardcap: number;
  image: string;
  contractAddress: string;
  twitter?: string;
  website?: string;
  telegram?: string;
}

export async function createToken(payload: CreateTokenPayload) {
  try {
    const response = await axios.post(
      `${BACKEND_URL}/api/v1/tokens/create`,
      payload,
    );
    // console.log("create token payload sent", payload);
    //   console.log("CreateToken response:", response.data);
    return { success: true, data: response.data };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "CreateToken error:",
        error.response?.data || error.message,
      );
      //   throw new Error(error.response?.data?.message || "Error creating token");
      return {
        success: false,
        error:
          (error as import("axios").AxiosError).response?.data ||
          (error as Error).message,
      };
    }
  }
}

export async function fetchAllTokens() {
  try {
    const response = await axios.get(`${BACKEND_URL}/api/v1/tokens`);

    // Handle both array and paginated response formats
    if (Array.isArray(response.data)) {
      return response.data;
    }

    // If backend returns paginated format, extract tokens array
    if (
      response.data &&
      response.data.tokens &&
      Array.isArray(response.data.tokens)
    ) {
      return response.data.tokens;
    }

    return [];
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return [];
    }
    console.warn("Notice fetching all tokens:", (error as Error).message);
    return [];
  }
}

export async function fetchTokens(page: number = 1, limit: number = 20) {
  try {
    // Try with pagination first
    const response = await axios.get(
      `${BACKEND_URL}/api/v1/tokens?limit=${limit}`,
    );

    // Check if response has pagination structure
    const data = response.data;
    if (data.tokens || data.total || data.totalPages) {
      return data;
    }

    // Fallback: if backend doesn't support pagination yet, simulate it
    const allTokens = Array.isArray(data) ? data : [];
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedTokens = allTokens.slice(startIndex, endIndex);

    return {
      tokens: paginatedTokens,
      total: allTokens.length,
      totalPages: Math.ceil(allTokens.length / limit),
      currentPage: page,
      hasMore: endIndex < allTokens.length,
    };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return {
        tokens: [],
        total: 0,
        totalPages: 0,
        currentPage: 1,
        hasMore: false,
      };
    }
    console.warn("Notice fetching tokens:", (error as Error).message);
    return {
      tokens: [],
      total: 0,
      totalPages: 0,
      currentPage: 1,
      hasMore: false,
    };
  }
}

type BuyPayload = {
  txHash: string;
  wallet: string;
  tokenAddress: string;
  amountInChainCurrency: number;
  amountInToken: number;
  price: number;
  value: number;
  chain: string;
  referredBy?: string | null;
};

export const buyToken = async (data: BuyPayload) => {
  try {
    console.info("Sending buy payload to backend:", data);
    const response = await axios.post(
      `${BACKEND_URL}/api/v1/transactions/buy`,
      data,
      {
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
    console.info("BuyToken response:", response.data);
    return { success: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response) {
      console.error("❌ Server error:", error.response.data);
      console.error("❌ Server status:", error.response.status);
      console.error("❌ Server headers:", error.response.headers);
      return { success: false, error: error.response.data };
    } else if (error instanceof Error) {
      console.error("❌ Network error:", error.message);
      return { success: false, error: error.message };
    } else {
      console.error("❌ An unknown error occurred during buyToken.");
      return { success: false, error: "Unknown error occurred" };
    }
  }
};

export const sellToken = async (data: BuyPayload) => {
  try {
    const response = await axios.post(
      `${BACKEND_URL}/api/v1/transactions/sell`,
      data,
      {
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
    console.info("sell payload sent: ", data);

    // console.log("SellToken response:", response.data);
    return { success: true, data: response.data };
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response) {
      console.error("Server error:", error.response.data);
      return { success: false, error: error.response.data };
    } else if (error instanceof Error) {
      console.error("Network error:", error.message);
      return { success: false, error: error.message };
    } else {
      console.error("An unknown error occurred during SellToken.");
      return { success: false, error: "Unknown error occurred" };
    }
  }
};

export interface CampaignPayload {
  coinName: string;
  ticker: string;
  description: string;
  campaignTitle: string;
  campaignBanner: string;
  creatorWallet: string;
  image: string;
  category: "MEME" | "AI";
  startDate: string; // ISO date string
  endDate: string; // ISO date string
  twitter?: string;
  website?: string;
  telegram?: string;
}

export async function createCampaign(campaignPayload: CampaignPayload) {
  try {
    const response = await axios.post(
      `${BACKEND_URL}/api/v1/campaigns`,
      campaignPayload,
    );
    // console.log("create campaign payload sent", campaignPayload);
    // console.log("CreateCampaign response:", response.data);
    const data = response.data;
    return { success: true, data };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "CreateCampaign error:",
        error.response?.data || error.message,
      );
      return { success: false, error: error.response?.data || error.message };
    }
    return {
      success: false,
      error: (error as Error).message || "Error creating campaign",
    };
  }
}

export async function fetchAllCampaigns() {
  try {
    const response = await axios.get(`${BACKEND_URL}/api/v1/campaigns`);

    // Handle both array and paginated response formats
    if (Array.isArray(response.data)) {
      return response.data;
    }

    // If backend returns paginated format, extract campaigns array
    if (
      response.data &&
      response.data.campaigns &&
      Array.isArray(response.data.campaigns)
    ) {
      return response.data.campaigns;
    }

    return [];
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return [];
    }
    console.warn("Notice fetching all campaigns:", (error as Error).message);
    return [];
  }
}

export async function fetchCampaigns(page: number = 1, limit: number = 12) {
  try {
    // Try with pagination first
    const response = await axios.get(
      `${BACKEND_URL}/api/v1/campaigns?page=${page}&limit=${limit}`,
    );

    // Check if response has pagination structure
    const data = response.data;
    if (data.campaigns || data.total || data.totalPages) {
      return data;
    }

    // Fallback: if backend doesn't support pagination yet, simulate it
    const allCampaigns = Array.isArray(data) ? data : [];
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedCampaigns = allCampaigns.slice(startIndex, endIndex);

    return {
      campaigns: paginatedCampaigns,
      total: allCampaigns.length,
      totalPages: Math.ceil(allCampaigns.length / limit),
      currentPage: page,
      hasMore: endIndex < allCampaigns.length,
    };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return {
        campaigns: [],
        total: 0,
        totalPages: 0,
        currentPage: 1,
        hasMore: false,
      };
    }
    console.warn("Notice fetching campaigns:", (error as Error).message);
    return {
      campaigns: [],
      total: 0,
      totalPages: 0,
      currentPage: 1,
      hasMore: false,
    };
  }
}

export async function fetchOcicatTokenPrice() {
  const pairAddress = "0x1df65d3a75AeCd000A9c17c97E99993aF01DbcD1";
  const apiUrl = `https://api.dexscreener.com/latest/dex/pairs/bsc/${pairAddress}`;

  try {
    const response = await axios.get(apiUrl);
    const data = response.data;

    if (!data || !data.pair) {
      throw new Error("Token data not found in response");
    }

    const pair = data.pair;
    // console.log(pair);

    return {
      price: parseFloat(pair.priceUsd),
      currentPrice: parseFloat(pair.priceUsd),
      marketCap: pair.marketCap,
      volume24h: pair.volume.h24,
      changePerDay: pair.priceChange.h24,
      liquidity: pair.liquidity.usd,
      contractAddress: pair.baseToken.address,
      image: pair.info.imageUrl,
      twitter:
        pair.info.socials.find(
          (s: { type: string; url: string }) => s.type === "twitter",
        )?.url || "",
      telegram:
        pair.info.socials.find(
          (s: { type: string; url: string }) => s.type === "telegram",
        )?.url || "",
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Error fetching Ocicat token price:",
        error.response?.data || error.message,
      );
      return { success: false, error: error.response?.data || error.message };
    }
    return {
      success: false,
      error: (error as Error).message || "Error fetching Ocicat token price",
    };
  }
}
export async function fetchTokenPriceFromDex(ca: `0x${string}`) {
  const apiUrl = `https://api.dexscreener.com/latest/dex/pairs/bsc/${ca}`;

  try {
    const response = await axios.get(apiUrl);
    const data = response.data;

    if (!data || !data.pair) {
      throw new Error("Token data not found in response");
    }

    const pair = data.pair;
    // console.log(pair);

    return {
      price: parseFloat(pair.priceUsd),
      currentPrice: parseFloat(pair.priceUsd),
      marketCap: pair.marketCap,
      volume24h: pair.volume.h24,
      changePerDay: pair.priceChange.h24,
      liquidity: pair.liquidity.usd,
      contractAddress: pair.baseToken.address,
      image: pair.info.imageUrl,
      twitter:
        pair.info.socials.find(
          (s: { type: string; url: string }) => s.type === "twitter",
        )?.url || "",
      telegram:
        pair.info.socials.find(
          (s: { type: string; url: string }) => s.type === "telegram",
        )?.url || "",
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Error fetching  token price:",
        error.response?.data || error.message,
      );
      return { success: false, error: error.response?.data || error.message };
    }
    return {
      success: false,
      error: (error as Error).message || "Error fetching  token price",
    };
  }
}

export interface CreateCommentPayload {
  tokenAddress: string;
  walletAddress: string;
  content: string;
  parentComment: string | null;
}

export async function createComment(payload: CreateCommentPayload) {
  try {
    await axios.post(`${BACKEND_URL}/api/v1/comments`, payload);
  } catch (error) {
    console.error("Error creating comment:", (error as Error).message);
  }
}

export async function fetchComments(tokenAddress: string) {
  try {
    const response = await axios.get(
      `${BACKEND_URL}/api/v1/comments/token/${tokenAddress}`,
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Error fetching comments:",
        error.response?.data || error.message,
      );
      return { success: false, error: error.response?.data || error.message };
    }
    return {
      success: false,
      error: (error as Error).message || "Error fetching comments",
    };
  }
}
export async function updateComment(
  id: string,
  wallet: string,
  content: string,
) {
  try {
    const response = await axios.put(
      `${BACKEND_URL}/api/v1/comments/${id}?wallet=${wallet}`,
      { content },
    );
    // console.log("Comment updated:", response.data);
    return response.data;
  } catch (error) {
    console.error("Error updating comment:", (error as Error).message);
    return {
      success: false,
      error: (error as Error).message || "Error updating comment",
    };
  }
}

export async function deleteComment(id: string, wallet: string) {
  try {
    const response = await axios.delete(
      `${BACKEND_URL}/api/v1/comments/${id}?wallet=${wallet}`,
    );
    const data = response.data;
    // console.log("Comment deleted:", response.data);
    return { data, success: true };
  } catch (error) {
    console.error("Error deleting comment:", (error as Error).message);
    return {
      success: false,
      error: (error as Error).message || "Error deleting comment",
    };
  }
}

export async function fetchUser(walletAddress: string) {
  try {
    const response = await axios.get(
      `${BACKEND_URL}/api/v1/profile/${walletAddress}`,
    );
    // console.log("fetched user data ", response.data)
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Error fetching user:",
        error.response?.data || error.message,
      );
      return { success: false, error: error.response?.data || error.message };
    }
    return {
      success: false,
      error: (error as Error).message || "Error fetching user",
    };
  }
}
