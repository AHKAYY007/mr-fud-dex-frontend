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

interface DexScreenerTokenItem {
  baseToken?: {
    address: string;
    symbol: string;
    name: string;
  };
  priceUsd?: string;
  priceChange?: {
    h24?: number;
  };
  marketCap?: number;
  fdv?: number;
}

async function fetchLiveTokenPrices(extraAddresses: string[] = []) {
  const addressSet = new Set<string>();

  // Add defaults
  DEFAULT_QUERY_ADDRESSES.forEach((addr) => addressSet.add(addr.toLowerCase()));

  // Add extra addresses (skip native BNB address since we map WBNB to it)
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

  try {
    // DexScreener allows querying multiple comma-separated token addresses (up to 30)
    // Batch into chunks of 25 if necessary
    const chunkSize = 25;
    for (let i = 0; i < addressList.length; i += chunkSize) {
      const chunk = addressList.slice(i, i + chunkSize);
      const url = `https://api.dexscreener.com/tokens/v1/bsc/${chunk.join(",")}`;

      const res = await axios.get<DexScreenerTokenItem[]>(url, {
        timeout: 4000,
      });
      if (Array.isArray(res.data)) {
        res.data.forEach((item) => {
          const addr = item.baseToken?.address?.toLowerCase();
          const pUsd = parseFloat(item.priceUsd || "0");
          const mCap = item.marketCap || item.fdv || 0;
          if (addr && !isNaN(pUsd) && pUsd > 0) {
            // Keep the first / best price returned by DexScreener
            if (!priceMap[addr]) {
              priceMap[addr] = {
                priceUSD: pUsd,
                change24h: item.priceChange?.h24,
                marketCap: mCap,
                fdv: item.fdv,
              };
            }
          }
        });
      }
    }
  } catch (err) {
    console.warn("Failed to fetch live token prices from DexScreener:", err);
  }

  // Ensure Native BNB address gets the same price & market cap as WBNB
  const wbnbKey = CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase();
  if (priceMap[wbnbKey]) {
    const bnbMCap =
      priceMap[wbnbKey].marketCap && priceMap[wbnbKey].marketCap > 0
        ? priceMap[wbnbKey].marketCap
        : priceMap[wbnbKey].priceUSD * 145_000_000; // ~145M BNB circulating supply
    priceMap[NATIVE_BNB_ADDRESS.toLowerCase()] = {
      ...priceMap[wbnbKey],
      marketCap: bnbMCap,
    };
    priceMap["0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"] = {
      ...priceMap[wbnbKey],
      marketCap: bnbMCap,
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
