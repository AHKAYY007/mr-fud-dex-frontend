"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  createChart,
  IChartApi,
  ISeriesApi,
  CandlestickSeries,
  CandlestickData,
  UTCTimestamp,
} from "lightweight-charts";
import { TokenItem } from "@/app/swap/TokenSelectorModal";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import {
  fetchMarketDataOHLCV,
  TimeframeOption,
} from "@/web3/hooks/useMarketDataOHLCV";

export function formatSmartPrice(price: number, forcedDecimals?: number) {
  if (!Number.isFinite(price)) return "--";
  if (price === 0) return "0.00";

  const abs = Math.abs(price);
  const sign = price < 0 ? "-" : "";

  if (typeof forcedDecimals === "number") {
    return sign + abs.toFixed(forcedDecimals);
  }

  if (abs >= 1000) {
    return (
      sign +
      abs.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  }
  if (abs >= 1) {
    return (
      sign +
      abs.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      })
    );
  }

  const exp = Math.floor(Math.log10(abs));
  const decimals = Math.min(15, Math.max(4, -exp + 4));
  const formatted = sign + abs.toFixed(decimals);
  return formatted.replace(/(\.\d*?[1-9])0+$/, "$1");
}

function computeSmartPriceFormat(
  candles: CandlestickData<UTCTimestamp>[],
  fallbackPrice: number,
) {
  let minP = Infinity;
  for (const c of candles) {
    for (const v of [c.open, c.high, c.low, c.close]) {
      if (Number.isFinite(v) && v > 0) {
        if (v < minP) minP = v;
      }
    }
  }

  if (!Number.isFinite(minP) || minP <= 0) {
    minP = fallbackPrice > 0 ? fallbackPrice : 1;
  }

  const exp = Math.floor(Math.log10(minP));
  let precision = 2;
  if (exp >= 2) {
    precision = 2;
  } else if (exp >= 0) {
    precision = 4;
  } else {
    precision = Math.min(15, Math.max(4, -exp + 4));
  }

  const minMove = Math.pow(10, -precision);
  const base = Math.pow(10, precision);

  const formatter = (price: number) => {
    return formatSmartPrice(price, precision);
  };

  return {
    type: "custom" as const,
    precision,
    minMove,
    base,
    formatter,
  };
}

interface SwapPriceChartProps {
  sellToken: TokenItem;
  buyToken: TokenItem;
  currentRate: number;
  onClose?: () => void;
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
  const lastCandleRef = useRef<CandlestickData<UTCTimestamp> | null>(null);
  const effectivePriceRef = useRef(currentRate > 0 ? currentRate : 1);

  const [timeframe, setTimeframe] = useState<TimeframeOption>("1H");
  const [isLoadingCandles, setIsLoadingCandles] = useState<boolean>(true);

  const effectivePrice = currentRate > 0 ? currentRate : 1;

  useEffect(() => {
    effectivePriceRef.current = effectivePrice;
  }, [effectivePrice]);

  // Real-time live data pairing: update current candle whenever effectivePrice ticks
  useEffect(() => {
    if (!seriesRef.current || !lastCandleRef.current || effectivePrice <= 0)
      return;
    const last = lastCandleRef.current;
    const updated = {
      time: last.time,
      open: last.open,
      high: Math.max(last.high, effectivePrice),
      low: Math.min(last.low, effectivePrice),
      close: effectivePrice,
    };
    try {
      seriesRef.current.update(updated);
    } catch {
      // Ignore transient update errors
    }
  }, [effectivePrice]);

  const loadCandles = useCallback(
    async (
      tokenAddress: string,
      tf: TimeframeOption,
      pairSymbols?: { sellSymbol: string; buySymbol: string },
    ) => {
      try {
        const candles = await fetchMarketDataOHLCV(
          tokenAddress,
          tf,
          pairSymbols,
        );
        return candles;
      } catch {
        return [];
      }
    },
    [],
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

    const initialPriceFormat = computeSmartPriceFormat(
      [],
      effectivePriceRef.current,
    );

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#00C950",
      downColor: "#FF4D4D",
      borderVisible: false,
      wickUpColor: "#00C950",
      wickDownColor: "#FF4D4D",
      priceFormat: initialPriceFormat,
    });

    chart.applyOptions({
      localization: {
        priceFormatter: initialPriceFormat.formatter,
      },
    });

    chartRef.current = chart;
    seriesRef.current = candlestickSeries;

    let isMounted = true;
    setIsLoadingCandles(true);

    // For chart data on BNB network:
    // If both tokens are BNB variants (BNB/WBNB), load WBNB candles.
    // Otherwise prefer the non-stable / non-BNB asset, since stable pairs are
    // charted against USD and BNB pairs against WBNB.
    const isBnbPair =
      (sellToken.symbol === "BNB" || sellToken.symbol === "WBNB") &&
      (buyToken.symbol === "BNB" || buyToken.symbol === "WBNB");

    const stableSymbols = new Set([
      "USDT",
      "USDC",
      "BUSD",
      "FDUSD",
      "TUSD",
      "DAI",
      "USDP",
      "USDD",
    ]);
    const isStable = (symbol: string) =>
      stableSymbols.has(symbol.toUpperCase());
    const isBnb = (symbol: string) => symbol === "BNB" || symbol === "WBNB";

    const tokenForChart = isBnbPair
      ? "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c"
      : isStable(sellToken.symbol) && !isStable(buyToken.symbol)
        ? buyToken.address
        : isStable(buyToken.symbol) && !isStable(sellToken.symbol)
          ? sellToken.address
          : isBnb(sellToken.symbol)
            ? buyToken.address
            : sellToken.address;

    const processCandles = (
      rawCandles: CandlestickData<UTCTimestamp>[],
      tokenUsed: string,
    ) => {
      if (rawCandles.length === 0) return [];
      const currentPrice = effectivePriceRef.current;
      const isChartBuyToken =
        tokenUsed === buyToken.address && tokenUsed !== sellToken.address;
      const isChartSellToken = tokenUsed === sellToken.address;

      if (currentPrice > 0) {
        if (isChartBuyToken) {
          const inverted = rawCandles.map((c) => ({
            time: c.time,
            open: c.open > 0 ? 1 / c.open : c.open,
            high: c.low > 0 ? 1 / c.low : c.low,
            low: c.high > 0 ? 1 / c.high : c.high,
            close: c.close > 0 ? 1 / c.close : c.close,
          }));
          const lastClose = inverted[inverted.length - 1].close;
          const scale = lastClose > 0 ? currentPrice / lastClose : 1;
          return inverted.map((c) => ({
            time: c.time,
            open: c.open * scale,
            high: c.high * scale,
            low: c.low * scale,
            close: c.close * scale,
          }));
        }

        if (isChartSellToken) {
          const lastClose = rawCandles[rawCandles.length - 1].close;
          const scale = lastClose > 0 ? currentPrice / lastClose : 1;
          // Scale only on true cross-denomination shifts (e.g. from USD candles to BNB quote)
          if (scale > 1.5 || scale < 0.6) {
            return rawCandles.map((c) => ({
              time: c.time,
              open: c.open * scale,
              high: c.high * scale,
              low: c.low * scale,
              close: c.close * scale,
            }));
          }
        }
      }

      return rawCandles;
    };

    void loadCandles(tokenForChart, timeframe, {
      sellSymbol: sellToken.symbol,
      buySymbol: buyToken.symbol,
    })
      .then((data) => {
        if (!isMounted || !seriesRef.current) return;
        try {
          const processed = processCandles(data, tokenForChart);
          if (processed.length > 0) {
            const dynamicFormat = computeSmartPriceFormat(
              processed,
              effectivePriceRef.current,
            );
            seriesRef.current.applyOptions({
              priceFormat: dynamicFormat,
            });
            chart.applyOptions({
              localization: {
                priceFormatter: dynamicFormat.formatter,
              },
            });
            seriesRef.current.setData(processed);
            lastCandleRef.current = processed[processed.length - 1];
            chart.timeScale().fitContent();
          }
        } catch {
          // Malformed candle payloads must never leave the overlay spinning.
        } finally {
          if (isMounted) setIsLoadingCandles(false);
        }
      })
      .catch(() => {
        if (isMounted) setIsLoadingCandles(false);
      });

    // Periodic background sync: fetch fresh candles respecting rate limits
    const pollIntervalMs = isBnbPair ? 15_000 : 30_000;
    const refreshTimer = setInterval(() => {
      if (!isMounted || !seriesRef.current) return;
      void loadCandles(tokenForChart, timeframe, {
        sellSymbol: sellToken.symbol,
        buySymbol: buyToken.symbol,
      }).then((freshData) => {
        if (!isMounted || !seriesRef.current || freshData.length === 0) return;
        try {
          const freshProcessed = processCandles(freshData, tokenForChart);
          if (freshProcessed.length > 0) {
            const dynamicFormat = computeSmartPriceFormat(
              freshProcessed,
              effectivePriceRef.current,
            );
            seriesRef.current.applyOptions({
              priceFormat: dynamicFormat,
            });
            seriesRef.current.setData(freshProcessed);
            lastCandleRef.current = freshProcessed[freshProcessed.length - 1];
          }
        } catch {
          // Ignore
        }
      });
    }, pollIntervalMs);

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
      clearInterval(refreshTimer);
      window.removeEventListener("resize", handleResize);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [
    sellToken.address,
    sellToken.symbol,
    buyToken.address,
    buyToken.symbol,
    timeframe,
    loadCandles,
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
          <span className="text-xs font-semibold text-white bg-white/10 px-2.5 py-0.5 rounded-full font-mono">
            {formatSmartPrice(effectivePrice)}
          </span>

          {/* Network Badge: BNB Chain */}
          <div className="flex items-center bg-black/40 px-2 py-0.5 rounded-lg border border-white/10 gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F0B90B]" />
            <span className="text-[10px] font-bold text-white">BNB Chain</span>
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
          <div className="absolute inset-0 bg-[#031C32]/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center gap-2">
            <div className="w-6 h-6 border-2 border-[#00C3FE] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs text-gray-400 font-medium">
              Loading chart data...
            </span>
          </div>
        )}
        <div ref={chartContainerRef} className="w-full h-full" />
      </div>
    </div>
  );
}
