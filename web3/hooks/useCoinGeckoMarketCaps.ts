"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { CONSTANTS } from "@/web3/config/constants";

const NATIVE_BNB_ADDRESS = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";

const COINGECKO_IDS: Record<string, string> = {
  [NATIVE_BNB_ADDRESS.toLowerCase()]: "binancecoin",
  [CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase()]: "wbnb",
  "0x55d398326f99059ff775485246999027b3197955":
    "binance-bridged-usdt-bnb-smart-chain",
  "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d":
    "binance-bridged-usdc-bnb-smart-chain",
  "0x2170ed0880ac9a755fd29b2688956bd959f933f8": "binance-peg-weth",
  "0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3": "binance-peg-dai",
  "0xcf6bb5389c92bdda8a3747ddb454cb7a64626c63": "venus",
  [CONSTANTS.OCICAT_TOKEN_ADDRESS.toLowerCase()]:
    process.env.NEXT_PUBLIC_OCICAT_TOKEN_ID || "ocicat-token",
};

interface CoinGeckoMarketItem {
  id: string;
  market_cap: number;
}

interface CoinGeckoContractResponse {
  market_data?: {
    market_cap?: {
      usd?: number;
    };
  };
}

function getCoinGeckoConfig() {
  const apiKey = process.env.NEXT_PUBLIC_COINGECKO_API_KEY;
  const baseURL =
    process.env.NEXT_PUBLIC_COINGECKO_PUBLIC_API_URL ||
    "https://api.coingecko.com/api/v3";
  const headers =
    apiKey && baseURL.includes("pro-api")
      ? { "x-cg-pro-api-key": apiKey }
      : apiKey
        ? { "x-cg-demo-api-key": apiKey }
        : undefined;

  return { baseURL, headers };
}

async function fetchContractMarketCap(address: string) {
  const { baseURL, headers } = getCoinGeckoConfig();
  const res = await axios.get<CoinGeckoContractResponse>(
    `${baseURL}/coins/binance-smart-chain/contract/${address}`,
    { headers, timeout: 5000 },
  );
  const cap = res.data?.market_data?.market_cap?.usd;
  return typeof cap === "number" && cap > 0 ? cap : 0;
}

async function fetchCoinGeckoMarketCaps(addresses: string[]) {
  const unique = Array.from(
    new Set(addresses.map((address) => address.toLowerCase())),
  ).filter(Boolean);
  if (unique.length === 0) return {};

  const caps: Record<string, number> = {};
  const ids = new Set<string>();
  const addressesById: Record<string, string[]> = {};
  const unknownAddresses: string[] = [];

  for (const address of unique) {
    const id = COINGECKO_IDS[address];
    if (id) {
      ids.add(id);
      addressesById[id] = [...(addressesById[id] || []), address];
    } else if (address !== "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee") {
      unknownAddresses.push(address);
    }
  }

  if (ids.size > 0) {
    try {
      const { baseURL, headers } = getCoinGeckoConfig();
      const res = await axios.get<CoinGeckoMarketItem[]>(
        `${baseURL}/coins/markets`,
        {
          params: {
            vs_currency: "usd",
            ids: Array.from(ids).join(","),
            per_page: 250,
            page: 1,
          },
          headers,
          timeout: 5000,
        },
      );
      for (const item of res.data || []) {
        if (typeof item.market_cap !== "number" || item.market_cap <= 0) {
          continue;
        }
        for (const address of addressesById[item.id] || []) {
          caps[address] = item.market_cap;
        }
      }
    } catch {
      // Keep other market caps available if a batched request fails.
    }
  }

  const concurrency = 4;
  for (let i = 0; i < unknownAddresses.length; i += concurrency) {
    const batch = unknownAddresses.slice(i, i + concurrency);
    const results = await Promise.allSettled(
      batch.map((address) => fetchContractMarketCap(address)),
    );
    results.forEach((result, index) => {
      if (result.status === "fulfilled" && result.value > 0) {
        caps[batch[index]] = result.value;
      }
    });
  }

  const nativeBnbCap = caps[NATIVE_BNB_ADDRESS.toLowerCase()];
  const wbnbCap = caps[CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase()];
  if (nativeBnbCap && !wbnbCap) {
    caps[CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase()] = nativeBnbCap;
  }
  if (wbnbCap && !nativeBnbCap) {
    caps[NATIVE_BNB_ADDRESS.toLowerCase()] = wbnbCap;
  }

  return caps;
}

export function useCoinGeckoMarketCaps(addresses: string[] = []) {
  const addressKey = useMemo(
    () =>
      Array.from(new Set(addresses.map((address) => address.toLowerCase())))
        .filter(Boolean)
        .sort()
        .join(","),
    [addresses],
  );

  const { data: marketCaps = {}, isLoading } = useQuery({
    queryKey: ["coingecko-market-caps", addressKey],
    queryFn: () =>
      fetchCoinGeckoMarketCaps(addressKey ? addressKey.split(",") : []),
    staleTime: 1000 * 60 * 5,
    refetchInterval: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  return { marketCaps, isLoading };
}
