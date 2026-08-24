"use client";
import { useEffect, useState, useRef, useMemo } from "react";
import axios, { AxiosResponse } from "axios";

type BinanceResponse = { price: string };
type CoinGeckoResponse = { binancecoin: { usd: number } };
type CoinCapResponse = { data: { priceUsd: string } };

interface CachedBNBPrice {
  price: number;
  loading: boolean;
  error: string | null;
  lastUpdated: number;
}

export function useCachedBNBPrice(): CachedBNBPrice {
  const [price, setPrice] = useState<number>(1000); // default fallback
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number>(0);
  const fetchedOnce = useRef<boolean>(false);

  // Cache duration: 30 seconds
  const CACHE_DURATION = 30000;

  const isCacheValid = useMemo(() => {
    return Date.now() - lastUpdated < CACHE_DURATION;
  }, [lastUpdated]);

  const fetchFreshPrice = async (): Promise<number> => {
    console.log("🔄 Fetching fresh BNB price...");

    const sources = [
      // Parallel API calls with timeout
      Promise.race([
        axios
          .get("https://api.binance.com/api/v3/ticker/price?symbol=BNBUSDT")
          .then((res) => {
            const price = parseFloat(res.data?.price);
            if (isNaN(price)) throw new Error("Invalid Binance price");
            return price;
          }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Binance timeout")), 3000),
        ),
      ]),
      Promise.race([
        axios
          .get(
            "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd",
          )
          .then((res) => {
            const price = res.data?.binancecoin?.usd;
            if (isNaN(price)) throw new Error("Invalid CoinGecko price");
            return price;
          }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("CoinGecko timeout")), 3000),
        ),
      ]),
      Promise.race([
        axios
          .get("https://api.coincap.io/v2/assets/binance-coin")
          .then((res) => {
            const price = parseFloat(res.data?.data?.priceUsd);
            if (isNaN(price)) throw new Error("Invalid CoinCap price");
            return price;
          }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("CoinCap timeout")), 3000),
        ),
      ]),
    ];

    try {
      const results = await Promise.allSettled(sources);

      // Return first successful result
      for (const result of results) {
        if (result.status === "fulfilled") {
          console.log(`✅ BNB price fetched: $${result.value}`);
          return result.value;
        }
      }

      throw new Error("All BNB price APIs failed");
    } catch (err) {
      console.error("❌ BNB price fetch error:", err);
      throw err;
    }
  };

  const fetchBNBPrice = async () => {
    setLoading(true);
    setError(null);

    try {
      let newPrice: number;

      if (price && isCacheValid) {
        console.log("💾 Using cached BNB price:", price);
        newPrice = price;
      } else {
        newPrice = await fetchFreshPrice();
        setLastUpdated(Date.now());
      }

      setPrice(newPrice);
      setError(null);
    } catch (err) {
      console.error("Failed to fetch BNB price:", err);
      setError(err instanceof Error ? err.message : "Unknown error");
      setPrice(1000); // fallback to default
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (fetchedOnce.current) return;

    fetchBNBPrice();
    fetchedOnce.current = true;
  }, []);

  // Auto-refresh cache every 30 seconds
  useEffect(() => {
    if (!fetchedOnce.current) return;

    const interval = setInterval(() => {
      if (price && !isCacheValid) {
        console.log("🔄 Cache expired, refreshing...");
        fetchBNBPrice();
      }
    }, CACHE_DURATION);

    return () => clearInterval(interval);
  }, [price, isCacheValid]);

  return { price, loading, error, lastUpdated };
}
