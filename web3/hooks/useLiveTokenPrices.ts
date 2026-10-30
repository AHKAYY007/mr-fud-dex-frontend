"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { CONSTANTS } from "@/web3/config/constants";
import { NATIVE_BNB_ADDRESS } from "@/app/swap/TokenSelectorModal";
import { useCoinGeckoMarketCaps } from "./useCoinGeckoMarketCaps";

export interface LiveTokenPrice {
  priceUSD: number;
  change24h?: number;
  marketCap?: number;
  fdv?: number;
}

export type TokenPriceMap = Record<string, LiveTokenPrice>;

// Default token addresses on BSC
const DEFAULT_QUERY_ADDRESSES = [
  "0x55d398326f99059fF775485246999027B3197955", // USDT
  "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", // USDC
  "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", // ETH
  "0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3", // DAI
  "0xcF6BB5389c92Bdda8a3747Ddb454cB7a64626C63", // XVS
  CONSTANTS.WBNB_CONTRACT_ADDRESS, // WBNB
  CONSTANTS.OCICAT_TOKEN_ADDRESS, // OCICAT
];

/**
 * fetchLiveTokenPrices:
 * Uses CoinGecko's simple/price API and GeckoTerminal's multi-token API on BSC.
 * DexScreener is not used.
 */
async function fetchLiveTokenPrices(extraAddresses: string[] = []) {
  const addressSet = new Set<string>();

  // Add defaults
  DEFAULT_QUERY_ADDRESSES.forEach((addr) => addressSet.add(addr.toLowerCase()));

  // Add extra addresses (skip native BNB address since we map WBNB/binancecoin to it)
  extraAddresses.forEach((addr) => {
    if (
      addr &&
      addr.toLowerCase() !== NATIVE_BNB_ADDRESS.toLowerCase() &&
      addr.toLowerCase() !== "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"
    ) {
      addressSet.add(addr.toLowerCase());
    }
  });

  const addressList = Array.from(addressSet);
  if (addressList.length === 0) return {};

  const priceMap: TokenPriceMap = {};

  // 1. Fetch from GeckoTerminal multi-token endpoint on BSC (official CoinGecko on-chain data)
  try {
    const chunkSize = 25;
    for (let i = 0; i < addressList.length; i += chunkSize) {
      const chunk = addressList.slice(i, i + chunkSize);
      const url = `https://api.geckoterminal.com/api/v2/networks/bsc/tokens/multi/${encodeURIComponent(chunk.join(","))}`;

      const res = await axios.get<{
        data?: Array<{
          attributes?: {
            address?: string;
            price_usd?: string;
            market_cap_usd?: string;
            fdv_usd?: string;
          };
        }>;
      }>(url, {
        headers: { Accept: "application/json;version=20230203" },
        timeout: 5000,
      });

      if (Array.isArray(res.data?.data)) {
        res.data.data.forEach((item) => {
          const addr = item.attributes?.address?.toLowerCase();
          const pUsd = parseFloat(item.attributes?.price_usd || "0");
          const mCap =
            parseFloat(item.attributes?.market_cap_usd || "0") ||
            parseFloat(item.attributes?.fdv_usd || "0") ||
            0;
          if (addr && !isNaN(pUsd) && pUsd > 0) {
            priceMap[addr] = {
              priceUSD: pUsd,
              marketCap: mCap > 0 ? mCap : undefined,
              fdv: parseFloat(item.attributes?.fdv_usd || "0") || undefined,
            };
          }
        });
      }
    }
  } catch (err) {
    console.warn("GeckoTerminal multi-token price fetch failed:", err);
  }

  // 2. Fetch curated CoinGecko simple/price for BNB and major pegged tokens
  try {
    const cgRes = await axios.get<
      Record<
        string,
        { usd?: number; usd_market_cap?: number; usd_24h_change?: number }
      >
    >(
      "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin,wbnb,binance-bridged-usdt-bnb-smart-chain,binance-bridged-usdc-bnb-smart-chain,binance-peg-weth,binance-peg-dai,venus,ocicat-token&vs_currencies=usd&include_market_cap=true&include_24hr_change=true",
      { timeout: 5000 },
    );

    const cgData = cgRes.data || {};

    const applyCoinGeckoData = (address: string, id: string) => {
      const item = cgData[id];
      if (!item || typeof item.usd !== "number") return;
      const existing = priceMap[address.toLowerCase()] || {
        priceUSD: item.usd,
      };
      priceMap[address.toLowerCase()] = {
        ...existing,
        priceUSD: item.usd,
        change24h: item.usd_24h_change,
        marketCap:
          item.usd_market_cap && item.usd_market_cap > 0
            ? item.usd_market_cap
            : existing.marketCap,
      };
    };

    applyCoinGeckoData(CONSTANTS.WBNB_CONTRACT_ADDRESS, "binancecoin");
    applyCoinGeckoData(NATIVE_BNB_ADDRESS, "binancecoin");
    applyCoinGeckoData(
      "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      "binancecoin",
    );
    applyCoinGeckoData(
      "0x55d398326f99059ff775485246999027b3197955",
      "binance-bridged-usdt-bnb-smart-chain",
    );
    applyCoinGeckoData(
      "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d",
      "binance-bridged-usdc-bnb-smart-chain",
    );
    applyCoinGeckoData(
      "0x2170ed0880ac9a755fd29b2688956bd959f933f8",
      "binance-peg-weth",
    );
    applyCoinGeckoData(
      "0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3",
      "binance-peg-dai",
    );
    applyCoinGeckoData("0xcf6bb5389c92bdda8a3747ddb454cb7a64626c63", "venus");
    applyCoinGeckoData(CONSTANTS.OCICAT_TOKEN_ADDRESS, "ocicat-token");
  } catch (err) {
    console.warn("CoinGecko simple/price query failed:", err);
  }

  // Ensure Native BNB address gets the same price & market cap as WBNB
  const wbnbKey = CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase();
  if (priceMap[wbnbKey]) {
    priceMap[NATIVE_BNB_ADDRESS.toLowerCase()] = {
      ...priceMap[wbnbKey],
    };
    priceMap["0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"] = {
      ...priceMap[wbnbKey],
    };
  }

  return priceMap;
}

/**
 * useLiveTokenPrices:
 * Fetches real-time market prices & 24h change for tokens from DexScreener.
 * Refreshes every 20 seconds.
 */
export function useLiveTokenPrices(extraAddresses: string[] = []) {
  const addressKey = Array.from(
    new Set([
      ...DEFAULT_QUERY_ADDRESSES,
      ...extraAddresses.filter(
        (address) =>
          address && address.toLowerCase() !== NATIVE_BNB_ADDRESS.toLowerCase(),
      ),
    ]),
  )
    .map((address) => address.toLowerCase())
    .sort()
    .join(",");

  const queryKey = ["live-token-prices", addressKey];

  const {
    data: prices = {},
    isLoading,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => fetchLiveTokenPrices(extraAddresses),
    staleTime: 20_000,
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });

  const capAddresses = useMemo(() => {
    const addresses = addressKey ? addressKey.split(",") : [];
    const nativeAddress = NATIVE_BNB_ADDRESS.toLowerCase();
    if (!addresses.includes(nativeAddress)) {
      addresses.push(nativeAddress);
    }
    return addresses;
  }, [addressKey]);
  const { marketCaps } = useCoinGeckoMarketCaps(capAddresses);

  const mergedPrices = useMemo(() => {
    const merged: TokenPriceMap = { ...prices };
    for (const [address, cap] of Object.entries(marketCaps)) {
      if (!Number.isFinite(cap) || cap <= 0) continue;
      const current = merged[address];
      merged[address] = current
        ? { ...current, marketCap: cap }
        : { priceUSD: 0, marketCap: cap };
    }
    return merged;
  }, [prices, marketCaps]);

  return {
    prices: mergedPrices,
    isLoading,
    refetch,
  };
}
