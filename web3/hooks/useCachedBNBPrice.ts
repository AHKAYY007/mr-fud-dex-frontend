"use client";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

const fetchFreshBNBPrice = () => {
  return Promise.any([
    // DexScreener BSC WBNB (fastest & most reliable in browser, directly reflects on-chain PancakeSwap price)
    axios
      .get(
        "https://api.dexscreener.com/tokens/v1/bsc/0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
        { timeout: 3000 },
      )
      .then((res) => {
        const val = parseFloat(res.data?.[0]?.priceUsd);
        if (isNaN(val) || val <= 0)
          throw new Error("Invalid DexScreener price");
        return val;
      }),

    // Binance public ticker (fastest when not geo/CORS blocked)
    axios
      .get("https://api.binance.com/api/v3/ticker/price?symbol=BNBUSDT", {
        timeout: 3000,
      })
      .then((res) => {
        const val = parseFloat(res.data?.price);
        if (isNaN(val) || val <= 0) throw new Error("Invalid Binance price");
        return val;
      }),

    // CoinGecko public simple price API
    axios
      .get(
        "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd",
        { timeout: 3000 },
      )
      .then((res) => {
        const val = res.data?.binancecoin?.usd;
        if (typeof val !== "number" || val <= 0)
          throw new Error("Invalid CoinGecko price");
        return val;
      }),
  ]);
};

export function useCachedBNBPrice() {
  const { data, isLoading, error, dataUpdatedAt } = useQuery({
    queryKey: ["bnb-price"],
    queryFn: fetchFreshBNBPrice,
    staleTime: 30_000,
    refetchInterval: 30_000,
    placeholderData: (prev) => prev ?? 714,
  });

  return {
    price: data ?? 714,
    loading: isLoading,
    error: error
      ? error instanceof Error
        ? error.message
        : "Failed to fetch BNB price"
      : null,
    lastUpdated: dataUpdatedAt,
  };
}
