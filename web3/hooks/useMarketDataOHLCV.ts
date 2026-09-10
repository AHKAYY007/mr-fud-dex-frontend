"use client";

import { limitSwapClient } from "@/lib/api/mrfud/client";
import { CandlestickData, UTCTimestamp } from "lightweight-charts";

export type TimeframeOption = "15m" | "1H" | "4H" | "1D" | "1W";

export async function fetchMarketDataOHLCV(
  tokenAddress: string,
  timeframe: TimeframeOption,
) {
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
    tf = "day";
    aggregate = 7;
  }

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
    return parsed;
  }

  return [];
}
