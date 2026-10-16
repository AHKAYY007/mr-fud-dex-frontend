"use client";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";

export interface TokenSparklineData {
  symbol: string;
  name: string;
  priceUSD: number;
  change24h: number;
  sparkline: number[];
  svgPath: string;
  isPositive: boolean;
  isLoading: boolean;
}

export function generateSmoothSparkline(
  points: number[],
  width = 180,
  height = 36,
  padding = 3,
) {
  if (!points || points.length < 2) {
    return `M 0 ${height / 2} L ${width} ${height / 2}`;
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min;

  if (range <= 0.00001) {
    return `M 0 ${height / 2} L ${width} ${height / 2}`;
  }

  const usableHeight = height - padding * 2;
  const coords = points.map((val, idx) => ({
    x: (idx / (points.length - 1)) * width,
    y: height - padding - ((val - min) / range) * usableHeight,
  }));

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i === 0 ? i : i - 1];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2 < coords.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  return d;
}

async function fetchSparklineForSymbol(symbol: "BNB" | "USDC" | "ETH") {
  const binanceSymbol =
    symbol === "BNB" ? "BNBUSDT" : symbol === "USDC" ? "USDCUSDT" : "ETHUSDT";

  try {
    const [tickerRes, klinesRes] = await Promise.all([
      axios.get(
        `https://api.binance.com/api/v3/ticker/24hr?symbol=${binanceSymbol}`,
        {
          timeout: 3500,
        },
      ),
      axios.get(
        `https://api.binance.com/api/v3/klines?symbol=${binanceSymbol}&interval=1h&limit=24`,
        { timeout: 3500 },
      ),
    ]);

    const price = parseFloat(tickerRes.data?.lastPrice);
    const change = parseFloat(tickerRes.data?.priceChangePercent);
    const candles = Array.isArray(klinesRes.data) ? klinesRes.data : [];

    const sparkline = candles
      .map((c: (string | number)[]) => parseFloat(String(c[4])))
      .filter((p: number) => !isNaN(p) && p > 0);

    if (!isNaN(price) && price > 0 && sparkline.length >= 2) {
      return {
        priceUSD: price,
        change24h: isNaN(change) ? 0 : change,
        sparkline,
      };
    }
  } catch {
    // Fall back to CoinGecko
  }

  // Fallback: CoinGecko public market API
  try {
    const coingeckoId =
      symbol === "BNB"
        ? "binancecoin"
        : symbol === "USDC"
          ? "usd-coin"
          : "ethereum";
    const res = await axios.get(
      `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${coingeckoId}&sparkline=true`,
      { timeout: 3500 },
    );

    if (Array.isArray(res.data) && res.data.length > 0) {
      const item = res.data[0];
      const price = parseFloat(item.current_price);
      const change = parseFloat(item.price_change_percentage_24h);
      const rawPrices: number[] = item.sparkline_in_7d?.price ?? [];
      const sparkline = rawPrices.slice(-24);

      if (!isNaN(price) && price > 0) {
        return {
          priceUSD: price,
          change24h: isNaN(change) ? 0 : change,
          sparkline: sparkline.length >= 2 ? sparkline : [price * 0.99, price],
        };
      }
    }
  } catch {
    // Both failed
  }

  // Default baseline
  const fallbackPrice = symbol === "BNB" ? 740 : symbol === "USDC" ? 1.0 : 2500;
  return {
    priceUSD: fallbackPrice,
    change24h: symbol === "BNB" ? 0.34 : symbol === "USDC" ? 0.01 : 1.2,
    sparkline: [fallbackPrice * 0.995, fallbackPrice, fallbackPrice * 1.005],
  };
}

export function useTokenSparklines() {
  const { data: bnbData, isLoading: isLoadingBnb } = useQuery({
    queryKey: ["sparkline-token", "BNB"],
    queryFn: () => fetchSparklineForSymbol("BNB"),
    staleTime: 60_000,
    refetchInterval: 60_000,
    placeholderData: {
      priceUSD: 740,
      change24h: 0.34,
      sparkline: [735, 738, 742, 740, 745, 741, 744],
    },
  });

  const { data: usdcData, isLoading: isLoadingUsdc } = useQuery({
    queryKey: ["sparkline-token", "USDC"],
    queryFn: () => fetchSparklineForSymbol("USDC"),
    staleTime: 60_000,
    refetchInterval: 60_000,
    placeholderData: {
      priceUSD: 1.0,
      change24h: 0.01,
      sparkline: [1.0001, 0.9998, 1.0002, 1.0, 1.0001],
    },
  });

  const { data: ethData, isLoading: isLoadingEth } = useQuery({
    queryKey: ["sparkline-token", "ETH"],
    queryFn: () => fetchSparklineForSymbol("ETH"),
    staleTime: 60_000,
    refetchInterval: 60_000,
    placeholderData: {
      priceUSD: 2500,
      change24h: -1.0,
      sparkline: [2520, 2510, 2500, 2505, 2500],
    },
  });

  const bnbSparkline = bnbData?.sparkline ?? [740, 741];
  const bnbChange = bnbData?.change24h ?? 0;
  const bnbPrice = bnbData?.priceUSD ?? 740;

  const usdcSparkline = usdcData?.sparkline ?? [1.0, 1.0];
  const usdcChange = usdcData?.change24h ?? 0;
  const usdcPrice = usdcData?.priceUSD ?? 1.0;

  const ethSparkline = ethData?.sparkline ?? [2500, 2505];
  const ethChange = ethData?.change24h ?? 0;
  const ethPrice = ethData?.priceUSD ?? 2500;

  const bnb: TokenSparklineData = {
    symbol: "BNB",
    name: "BNB",
    priceUSD: bnbPrice,
    change24h: bnbChange,
    sparkline: bnbSparkline,
    svgPath: generateSmoothSparkline(bnbSparkline),
    isPositive: bnbChange >= 0,
    isLoading: isLoadingBnb,
  };

  const usdc: TokenSparklineData = {
    symbol: "USDC",
    name: "USDC",
    priceUSD: usdcPrice,
    change24h: usdcChange,
    sparkline: usdcSparkline,
    svgPath: generateSmoothSparkline(usdcSparkline),
    isPositive: usdcChange >= 0,
    isLoading: isLoadingUsdc,
  };

  const eth: TokenSparklineData = {
    symbol: "ETH",
    name: "ETH",
    priceUSD: ethPrice,
    change24h: ethChange,
    sparkline: ethSparkline,
    svgPath: generateSmoothSparkline(ethSparkline),
    isPositive: ethChange >= 0,
    isLoading: isLoadingEth,
  };

  return { bnb, usdc, eth };
}
