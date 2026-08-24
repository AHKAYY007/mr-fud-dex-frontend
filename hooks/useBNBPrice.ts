"use client";
import { useEffect, useState, useRef } from "react";
import axios, { AxiosResponse } from "axios";

type BinanceResponse = { price: string };
type CoinGeckoResponse = { binancecoin: { usd: number } };
type CoinCapResponse = { data: { priceUsd: string } };

export function useBNBPrice() {
  const [price, setPrice] = useState<number>(1000); // default fallback
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const fetchedOnce = useRef<boolean>(false);

  useEffect(() => {
    if (fetchedOnce.current) return;

    const fetchPrice = async () => {
      setLoading(true);

      const tryFetch = async <T>(
        url: string,
        extractor: (data: T) => number | null,
      ): Promise<boolean> => {
        try {
          const response: AxiosResponse<T> = await axios.get(url);
          const bnbPrice = extractor(response.data);
          if (bnbPrice !== null && !isNaN(bnbPrice)) {
            setPrice(bnbPrice);
            setError(null);
            return true;
          }
        } catch (err) {
          console.warn(`Failed to fetch from ${url}`, err);
        }
        return false;
      };

      let success = await tryFetch<BinanceResponse>(
        "https://api.binance.com/api/v3/ticker/price?symbol=BNBUSDT",
        (data) => parseFloat(data.price),
      );

      if (!success) {
        success = await tryFetch<CoinGeckoResponse>(
          "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd",
          (data) => data.binancecoin?.usd ?? null,
        );
      }

      if (!success) {
        success = await tryFetch<CoinCapResponse>(
          "https://api.coincap.io/v2/assets/binance-coin",
          (data) => parseFloat(data.data?.priceUsd),
        );
      }

      if (!success) {
        setError("Failed to fetch BNB price from all sources.");
      }

      setLoading(false);
      fetchedOnce.current = true;
    };

    fetchPrice();
  }, []);

  return { price, loading, error };
}
