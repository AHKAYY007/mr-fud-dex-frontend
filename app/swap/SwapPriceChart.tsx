"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  createChart,
  IChartApi,
  ISeriesApi,
  CandlestickSeries,
  CandlestickData,
  Time,
} from "lightweight-charts";
import { TokenItem } from "@/app/swap/TokenSelectorModal";
import VerifiedBadge from "@/components/ui/VerifiedBadge";

interface SwapPriceChartProps {
  sellToken: TokenItem;
  buyToken: TokenItem;
  currentRate: number;
  onClose?: () => void;
}

type Timeframe = "15m" | "1H" | "4H" | "1D" | "1W";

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
  const [isLoadingCandles, setIsLoadingCandles] = useState<boolean>(true);

  const effectivePrice = currentRate > 0 ? currentRate : 1;

  // Fetch real OHLCV data from GeckoTerminal public API
  const fetchGeckoTerminalCandles = useCallback(
    async (tokenAddress: string, chain: "BSC" | "ETH", tf: Timeframe) => {
      const network = chain === "BSC" ? "bsc" : "eth";
      const tfEndpoint =
        tf === "15m"
          ? "minute?aggregate=15&limit=100"
          : tf === "1H"
            ? "hour?aggregate=1&limit=100"
            : tf === "4H"
              ? "hour?aggregate=4&limit=100"
              : tf === "1D"
                ? "day?aggregate=1&limit=100"
                : "day?aggregate=7&limit=100";

      try {
        // 1. Fetch top liquidity pool for token
        const poolRes = await fetch(
          `https://api.geckoterminal.com/api/v2/networks/${network}/tokens/${tokenAddress}/pools?page=1`,
          { headers: { Accept: "application/json" } },
        );

        if (!poolRes.ok) throw new Error("GeckoTerminal pool lookup failed");
        const poolJson = await poolRes.json();
        const poolAddress = poolJson.data?.[0]?.attributes?.address;

        if (!poolAddress) throw new Error("No active pool on GeckoTerminal");

        // 2. Fetch OHLCV candles
        const ohlcvRes = await fetch(
          `https://api.geckoterminal.com/api/v2/networks/${network}/pools/${poolAddress}/ohlcv/${tfEndpoint}`,
          { headers: { Accept: "application/json" } },
        );

        if (!ohlcvRes.ok) throw new Error("GeckoTerminal OHLCV fetch failed");
        const ohlcvJson = await ohlcvRes.json();
        const rawList = ohlcvJson.data?.attributes?.ohlcv_list;

        if (!Array.isArray(rawList) || rawList.length === 0) {
          throw new Error("Empty candle list");
        }

        // GeckoTerminal returns newest first: [timestamp, open, high, low, close, volume]
        const sorted = [...rawList].reverse();
        return sorted.map(
          (candle: [number, number, number, number, number, number]) => ({
            time: candle[0] as Time,
            open: candle[1],
            high: candle[2],
            low: candle[3],
            close: candle[4],
          }),
        );
      } catch {
        // Fallback: Generate continuous anchor candles around live spot rate
        const now = Math.floor(Date.now() / 1000);
        const intervalSec =
          tf === "15m" ? 900 : tf === "1H" ? 3600 : tf === "4H" ? 14400 : 86400;
        const candles: CandlestickData<Time>[] = [];
        let price = effectivePrice;

        for (let i = 50; i >= 0; i--) {
          const t = (now - i * intervalSec) as Time;
          const open = price;
          const close = i === 0 ? effectivePrice : price;
          candles.push({
            time: t,
            open,
            high: Math.max(open, close) * 1.002,
            low: Math.min(open, close) * 0.998,
            close,
          });
        }
        return candles;
      }
    },
    [effectivePrice],
  );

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

    chartRef.current = chart;
    seriesRef.current = candlestickSeries;

    let isMounted = true;
    setIsLoadingCandles(true);

    const tokenForChart =
      sellToken.symbol !== "BNB" ? sellToken.address : buyToken.address;

    fetchGeckoTerminalCandles(tokenForChart, selectedChain, timeframe).then(
      (data) => {
        if (isMounted && seriesRef.current) {
          seriesRef.current.setData(data);
          setIsLoadingCandles(false);
        }
      },
    );

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener("resize", handleResize);

    return () => {
      isMounted = false;
      window.removeEventListener("resize", handleResize);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [
    sellToken.address,
    sellToken.symbol,
    buyToken.address,
    selectedChain,
    timeframe,
    fetchGeckoTerminalCandles,
  ]);

  return (
    <div className="w-full bg-[#031C32] border border-white/10 rounded-[20px] p-4 flex flex-col gap-3 shadow-xl animate-in fade-in duration-200">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 font-bold text-white text-sm">
            <span>{sellToken.symbol}</span>
            {sellToken.isVerified && <VerifiedBadge size="sm" />}
            <span className="text-gray-400">/</span>
            <span className="text-[#00C3FE]">{buyToken.symbol}</span>
            {buyToken.isVerified && <VerifiedBadge size="sm" />}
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

      {/* Chart Canvas with Loading Overlay */}
      <div className="relative w-full h-[320px] rounded-xl overflow-hidden">
        {isLoadingCandles && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 backdrop-blur-xs text-xs text-[#00C3FE] font-medium">
            Loading market candles...
          </div>
        )}
        <div ref={chartContainerRef} className="w-full h-full" />
      </div>
    </div>
  );
}
