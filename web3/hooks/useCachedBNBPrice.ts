"use client";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

const fetchFreshBNBPrice = () => {
  return Promise.any([
    // Binance public ticker (fastest, ~50-80ms)
    axios
      .get("https://api.binance.com/api/v3/ticker/price?symbol=BNBUSDT", {
        timeout: 3000,
      })
      .then((res) => {
        const val = parseFloat(res.data?.price);
        if (isNaN(val) || val <= 0) throw new Error("Invalid Binance price");
        return val;
      }),

    // CryptoCompare public price API (reliable secondary)
    axios
      .get("https://min-api.cryptocompare.com/data/price?fsym=BNB&tsyms=USD", {
        timeout: 3000,
      })
      .then((res) => {
        const val = parseFloat(res.data?.USD);
        if (isNaN(val) || val <= 0)
          throw new Error("Invalid CryptoCompare price");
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
    placeholderData: (prev) => prev ?? 1000,
  });

  return {
    price: data ?? 1000,
    loading: isLoading,
    error: error
      ? error instanceof Error
        ? error.message
        : "Failed to fetch BNB price"
      : null,
    lastUpdated: dataUpdatedAt,
  };
}
