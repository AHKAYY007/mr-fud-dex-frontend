"use client";

import { limitSwapClient } from "@/lib/api/mrfud/client";
import { CandlestickData, UTCTimestamp } from "lightweight-charts";

export type TimeframeOption = "15m" | "1H" | "4H" | "1D" | "1W";

// Normalize token symbol by stripping wrapped prefixes where appropriate for public CEX spot pairing
function getBinanceSymbol(sellSymbol: string, buySymbol: string) {
  const norm = (s: string) => {
    const upper = s.toUpperCase();
    if (upper === "WBNB") return "BNB";
    if (upper === "WETH") return "ETH";
    if (upper === "WBTC") return "BTC";
    return upper;
  };

  const base = norm(sellSymbol);
  const quote = norm(buySymbol);

  // If identical (e.g. BNB/WBNB), default to BNBUSDT
  if (base === quote) {
    if (base === "BNB") return "BNBUSDT";
    if (base === "ETH") return "ETHUSDT";
    if (base === "BTC") return "BTCUSDT";
    return null;
  }

  // Common direct Binance pairs
  const candidatePairs = [`${base}${quote}`, `${quote}${base}`];

  const knownBases = [
    "BNB",
    "BTC",
    "ETH",
    "SOL",
    "DOGE",
    "XRP",
    "ADA",
    "CAKE",
    "TWT",
    "TRX",
  ];
  const knownQuotes = [
    "USDT",
    "USDC",
    "FDUSD",
    "BUSD",
    "TUSD",
    "BTC",
    "ETH",
    "BNB",
  ];

  for (const pair of candidatePairs) {
    for (const b of knownBases) {
      for (const q of knownQuotes) {
        if (b !== q && pair === `${b}${q}`) {
          return pair;
        }
      }
    }
  }

  // Fallback: if one is BNB or USDT
  if (base === "BNB" || quote === "BNB") {
    const other = base === "BNB" ? quote : base;
    if (other === "USDT" || other === "USDC") return `BNB${other}`;
    return "BNBUSDT";
  }

  return null;
}

// lightweight-charts v5 throws "Value is null" during draw if candles are
// unsorted or contain duplicate timestamps, so always normalize the series.
function sanitizeCandles(candles: CandlestickData<UTCTimestamp>[]) {
  const byTime = new Map<number, CandlestickData<UTCTimestamp>>();

  for (const candle of candles) {
    const time = Number(candle.time);
    const values = [candle.open, candle.high, candle.low, candle.close];

    if (!Number.isFinite(time) || time <= 0) continue;
    if (!values.every((value) => Number.isFinite(value))) continue;

    byTime.set(time, { ...candle, time: time as UTCTimestamp });
  }

  return [...byTime.values()].sort(
    (a, b) => Number(a.time) - Number(b.time),
  );
}

const BINANCE_INTERVAL_MAP: Record<TimeframeOption, string> = {
  "15m": "15m",
  "1H": "1h",
  "4H": "4h",
  "1D": "1d",
  "1W": "1w",
};

async function fetchBinanceKlines(symbol: string, timeframe: TimeframeOption) {
  const interval = BINANCE_INTERVAL_MAP[timeframe] || "1h";
  const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=100`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Binance klines failed with status ${res.status}`);
  }

  const raw = (await res.json()) as Array<
    [number, string, string, string, string, string, ...unknown[]]
  >;

  const parsed: CandlestickData<UTCTimestamp>[] = raw.map((k) => ({
    time: Math.floor(k[0] / 1000) as UTCTimestamp,
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
  }));

  return sanitizeCandles(parsed);
}

export async function fetchMarketDataOHLCV(
  tokenAddress: string,
  timeframe: TimeframeOption,
  options?: {
    sellSymbol?: string;
    buySymbol?: string;
  },
) {
  // 1. If pair can be represented by live Binance klines, use it for 100% reliable live candles
  if (options?.sellSymbol && options?.buySymbol) {
    const binanceSymbol = getBinanceSymbol(
      options.sellSymbol,
      options.buySymbol,
    );
    if (binanceSymbol) {
      try {
        const binanceCandles = await fetchBinanceKlines(
          binanceSymbol,
          timeframe,
        );
        if (binanceCandles.length > 0) {
          return binanceCandles;
        }
      } catch {
        // Fall back to backend / GeckoTerminal
      }
    }
  }

  // 2. Fallback to backend /market-data/ohlcv proxy
  let tf: "minute" | "hour" | "day" = "hour";
  let aggregate = 1;
  const limit = 100;

  if (timeframe === "15m") {
    tf = "minute";
    aggregate = 15;
  } else if (timeframe === "1H") {
    tf = "hour";
    aggregate = 1;
  } else if (timeframe === "4H") {
    tf = "hour";
    aggregate = 4;
  } else if (timeframe === "1D") {
    tf = "day";
    aggregate = 1;
  } else if (timeframe === "1W") {
    // Upstream GeckoTerminal enforces aggregate = 1 for day timeframe
    tf = "day";
    aggregate = 1;
  }

  try {
    const res = await limitSwapClient.get({
      path: "/market-data/ohlcv",
      query: {
        token: tokenAddress,
        timeframe: tf,
        aggregate,
        limit,
      },
    });

    const data = await res.json();

    if (Array.isArray(data.candles) && data.candles.length > 0) {
      const parsed: CandlestickData<UTCTimestamp>[] = data.candles.map((c) => {
        const rawNum =
          typeof c.timestamp === "number"
            ? c.timestamp
            : Math.floor(new Date(c.timestamp).getTime() / 1000);
        const timeVal: UTCTimestamp = rawNum as UTCTimestamp;
        const point: CandlestickData<UTCTimestamp> = {
          time: timeVal,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        };
        return point;
      });
      return sanitizeCandles(parsed);
    }
  } catch {
    // If backend proxy fails or is throttled
  }

  return [];
}
