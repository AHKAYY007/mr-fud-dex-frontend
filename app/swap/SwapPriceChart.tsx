"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  createChart,
  IChartApi,
  ISeriesApi,
  CandlestickSeries,
  CandlestickData,
  Time,
} from "lightweight-charts";
import { TokenItem } from "@/app/swap/TokenSelectorModal";

interface SwapPriceChartProps {
  sellToken: TokenItem;
  buyToken: TokenItem;
  currentRate: number;
  onClose?: () => void;
}

type Timeframe = "15m" | "1H" | "4H" | "1D" | "1W";

// Generate synthetic candle history around the real exchange rate
function generateSyntheticCandles(
  basePrice: number,
  count: number = 60,
  timeframe: Timeframe,
) {
  const candles: CandlestickData<Time>[] = [];
  const now = Math.floor(Date.now() / 1000);
  const intervalSeconds =
    timeframe === "15m"
      ? 900
      : timeframe === "1H"
        ? 3600
        : timeframe === "4H"
          ? 14400
          : timeframe === "1D"
            ? 86400
            : 604800;

  const validBase = basePrice > 0 ? basePrice : 1;
  let runningClose = validBase * (1 - 0.05 + Math.random() * 0.02);

  for (let i = count; i >= 0; i--) {
    const time = (now - i * intervalSeconds) as Time;
    const volatility = validBase * 0.015;
    const change = (Math.random() - 0.48) * volatility;
    const open = runningClose;
    const close = Math.max(open + change, validBase * 0.01);
    const high = Math.max(open, close) + Math.random() * (volatility * 0.5);
    const low = Math.min(open, close) - Math.random() * (volatility * 0.5);
    runningClose = close;

    candles.push({
      time,
      open,
      high,
      low,
      close: i === 0 ? validBase : close,
    });
  }

  return candles;
}

export default function SwapPriceChart({
  sellToken,
  buyToken,
  currentRate,
  onClose,
}: SwapPriceChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  const [timeframe, setTimeframe] = useState<Timeframe>("1H");
  const [selectedChain, setSelectedChain] = useState<"BSC" | "ETH">("BSC");

  const effectivePrice = currentRate > 0 ? currentRate : 1;

  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Initialize Lightweight Chart
    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 320,
      layout: {
        background: { color: "transparent" },
        textColor: "#94A3B8",
      },
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.04)" },
        horzLines: { color: "rgba(255, 255, 255, 0.04)" },
      },
      crosshair: {
        vertLine: { color: "#00C3FE", width: 1, style: 2 },
        horzLine: { color: "#00C3FE", width: 1, style: 2 },
      },
      timeScale: {
        borderColor: "rgba(255, 255, 255, 0.1)",
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: {
        borderColor: "rgba(255, 255, 255, 0.1)",
      },
    });

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#00C950",
      downColor: "#FF4D4D",
      borderVisible: false,
      wickUpColor: "#00C950",
      wickDownColor: "#FF4D4D",
    });

    const data = generateSyntheticCandles(effectivePrice, 80, timeframe);
    candlestickSeries.setData(data);

    chartRef.current = chart;
    seriesRef.current = candlestickSeries;

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [effectivePrice, timeframe, selectedChain]);

  return (
    <div className="w-full bg-[#031C32] border border-white/10 rounded-[20px] p-4 flex flex-col gap-3 shadow-xl animate-in fade-in duration-200">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 font-bold text-white text-sm">
            <span>{sellToken.symbol}</span>
            <span className="text-gray-400">/</span>
            <span className="text-[#00C3FE]">{buyToken.symbol}</span>
          </div>
          <span className="text-xs font-semibold text-white bg-white/10 px-2 py-0.5 rounded-full">
            {effectivePrice.toFixed(4)}
          </span>

          {/* Chain Selector */}
          <div className="flex items-center bg-black/40 p-0.5 rounded-lg border border-white/10">
            {(["BSC", "ETH"] as const).map((chain) => (
              <button
                key={chain}
                onClick={() => setSelectedChain(chain)}
                className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-colors ${
                  selectedChain === chain
                    ? "bg-[#00C3FE] text-black"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {chain}
              </button>
            ))}
          </div>
        </div>

        {/* Timeframe Selector & Close Button */}
        <div className="flex items-center gap-1">
          <div className="flex items-center bg-black/40 p-0.5 rounded-lg border border-white/10">
            {(["15m", "1H", "4H", "1D", "1W"] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition-colors ${
                  timeframe === tf
                    ? "bg-[#174975] text-[#00C3FE]"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-gray-300 hover:text-white transition-colors ml-1 text-xs"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Chart Canvas */}
      <div
        ref={chartContainerRef}
        className="w-full h-[320px] relative rounded-xl overflow-hidden"
      />
    </div>
  );
}
