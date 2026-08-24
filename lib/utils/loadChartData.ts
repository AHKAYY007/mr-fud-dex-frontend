"use client";
import { fetchTokenTrades } from "@/lib/api/trades";
import { aggregateTradesToCandles } from "@/lib/utils/aggregateCandles";
import { useChartStore } from "@/store/chartStore";
import { Candle } from "@/types/Trade";
import { Trade } from "@/types/Trade";

export async function loadChartData(
  pairAddress: string,
  currentPrice: number,
  setCandles: (candles: Candle[]) => void,
): Promise<void> {
  try {
    const trades: Trade[] = await fetchTokenTrades(pairAddress);
    const candles: Candle[] = aggregateTradesToCandles(trades, currentPrice);
    setCandles(candles);
    // console.log("Fetched trades:", trades);
    // console.log("Aggregated candles:", candles);
  } catch (error) {
    console.error("Failed to fetch or process trades:", error);
  }
}
