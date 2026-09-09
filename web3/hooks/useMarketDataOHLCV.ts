"use client";

import { limitSwapClient } from "@/lib/api/mrfud/client";
import { CandlestickData, UTCTimestamp } from "lightweight-charts";

export type TimeframeOption = "15m" | "1H" | "4H" | "1D" | "1W";

interface RawCandleResponse {
  data?: {
    attributes?: {
      ohlcv_list?: Array<[number, number, number, number, number, number]>;
    };
  };
  ohlcv_list?: Array<[number, number, number, number, number, number]>;
  candles?: Array<{
    time: number | string;
    open: number;
    high: number;
    low: number;
    close: number;
  }>;
}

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

  const json: RawCandleResponse = await res.json();
  const rawList = json.data?.attributes?.ohlcv_list || json.ohlcv_list || [];

  if (Array.isArray(rawList) && rawList.length > 0) {
    const sorted = [...rawList].reverse();
    return sorted.map((candle) => {
      const timeVal: UTCTimestamp = candle[0] as UTCTimestamp;
      const point: CandlestickData<UTCTimestamp> = {
        time: timeVal,
        open: candle[1],
        high: candle[2],
        low: candle[3],
        close: candle[4],
      };
      return point;
    });
  }

  if (Array.isArray(json.candles) && json.candles.length > 0) {
    const parsed: CandlestickData<UTCTimestamp>[] = json.candles.map((c) => {
      const rawNum =
        typeof c.time === "number"
          ? c.time
          : Math.floor(new Date(c.time).getTime() / 1000);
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
