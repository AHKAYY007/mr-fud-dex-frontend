"use client";
import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickData,
  CandlestickSeries,
  IPriceLine,
  Time,
  ISeriesApi,
  IChartApi,
} from "lightweight-charts";
import { useChartStore } from "@/store/chartStore";
import { useChartData } from "@/hooks/useChartData";

export default function LightweightTradingChart({
  pairAddress,
  currentPrice,
}: {
  pairAddress: string;
  currentPrice: number;
}) {
  useChartData(pairAddress, currentPrice);

  const candles = useChartStore((state) => state.candles);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const scaleFactorRef = useRef<number>(1);

  // Coerce to number safely
  const toNum = (v: unknown): number => {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  // Detect scale factor
  const computeScaleFactor = (rawMax: number): number => {
    if (!Number.isFinite(rawMax) || rawMax <= 0) return 1;
    const SAFE_MAX = 9e13;
    if (rawMax <= SAFE_MAX) return 1;
    const k = Math.ceil(Math.log10(rawMax / 1e9));
    return Math.pow(10, Math.max(0, k));
  };

  // Formatter
  function formatPrice(value: number): string {
    if (!Number.isFinite(value)) return "-";
    if (value === 0) return "0";

    const abs = Math.abs(value);

    if (abs < 0.00001) {
      const str = value.toFixed(16);
      const m = str.match(/^0\.0+/);
      if (m) {
        const zerosCount = m[0].length - 2;
        const rest = str.slice(m[0].length);
        const nonZeroDigit = rest.replace(/^0+/, "").charAt(0);
        if (nonZeroDigit) return `0.0{${zerosCount}}${nonZeroDigit}`;
      }
      return value.toExponential(2);
    }

    if (abs >= 1e9) return (value / 1e9).toFixed(2) + "B";
    if (abs >= 1e6) return (value / 1e6).toFixed(2) + "M";
    if (abs >= 1e3) return (value / 1e3).toFixed(2) + "K";

    return value.toFixed(5);
  }

  // Init chart once
  useEffect(() => {
    if (!chartContainerRef.current || chartRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { color: "#0b0b0b00" },
        textColor: "#ffffff",
      },
      grid: {
        vertLines: { color: "#23233a" },
        horzLines: { color: "#23233a" },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: true,
        barSpacing: 1,
      },
      rightPriceScale: {
        borderColor: "#2B2B43",
        scaleMargins: { top: 0.15, bottom: 0.05 },
        entireTextOnly: true,
        visible: true,
      },
      localization: {
        priceFormatter: formatPrice,
      },
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#00E396",
      downColor: "#FF4560",
      borderVisible: false,
      wickUpColor: "#00E396",
      wickDownColor: "#FF4560",
      priceFormat: {
        type: "custom",
        formatter: formatPrice,
      },
    });

    chartRef.current = chart;
    seriesRef.current = series;

    return () => {
      priceLinesRef.current.forEach((pl) => series.removePriceLine(pl));
      priceLinesRef.current = [];
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Update data + calibration
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series || candles.length === 0) return;

    const rawHighs = candles.map((c) => toNum(c.high));
    const rawOpens = candles.map((c) => toNum(c.open));
    const rawLows = candles.map((c) => toNum(c.low));
    const rawCloses = candles.map((c) => toNum(c.close));
    const rawMax = Math.max(
      ...rawHighs,
      ...rawOpens,
      ...rawLows,
      ...rawCloses,
      toNum(currentPrice)
    );

    const scaleFactor = computeScaleFactor(rawMax);
    scaleFactorRef.current = scaleFactor;

    const formatted: CandlestickData[] = candles.map((c) => ({
      time: c.time as Time,
      open: toNum(c.open) / scaleFactor,
      high: toNum(c.high) / scaleFactor,
      low: toNum(c.low) / scaleFactor,
      close: toNum(c.close) / scaleFactor,
    }));
    series.setData(formatted);

    const screenWidth = window.innerWidth;
    let visibleCount = 50;
    if (screenWidth > 1024) visibleCount = 50;
    else if (screenWidth > 768) visibleCount = 30;
    else visibleCount = 5;

    chart.timeScale().setVisibleLogicalRange({
      from: -visibleCount,
      to: formatted.length,
    });

    series.applyOptions({
      autoscaleInfoProvider: () => {
        const lows = formatted.map((c) => c.low);
        const highs = formatted.map((c) => c.high);
        const currentNorm = toNum(currentPrice) / scaleFactor;
        const max = Math.max(...highs, currentNorm, 0);
        const range = Math.max(max - 0, Number.EPSILON);
        const paddingTop = range * 0.12;

        return {
          priceRange: {
            minValue: 0,
            maxValue: max + paddingTop,
          },
        };
      },
    });

    // Calibration
    const clearCalibration = () => {
      priceLinesRef.current.forEach((pl) => series.removePriceLine(pl));
      priceLinesRef.current = [];
    };

    const niceStep = (min: number, max: number, targetTicks = 10) => {
      const range = Math.max(max - min, Number.EPSILON);
      const rough = range / targetTicks;
      const power = Math.pow(10, Math.floor(Math.log10(rough)));
      const candidates = [1, 2, 5].map((m) => m * power);
      return candidates.reduce((best, curr) =>
        Math.abs(curr - rough) < Math.abs(best - rough) ? curr : best
      );
    };

    const addCalibration = () => {
      clearCalibration();

      const highs = formatted.map((c) => c.high);
      const currentNorm = toNum(currentPrice) / scaleFactor;
      const max = Math.max(...highs, currentNorm, 0);
      const extendedMax = max > 0 ? max * 2 : 1e-8;

      const step = niceStep(0, extendedMax, 10);

      const levels: number[] = [];
      for (let v = 0; v <= extendedMax + step / 2; v += step) {
        if (Math.abs(v - currentNorm) < step / 2) continue;
        levels.push(v);
      }

      // Deduplicate levels by rounding to avoid near-identical lines
      const deduped = Array.from(
        new Set(levels.map((lvl) => Number(lvl.toFixed(8))))
      );
      const limitedLevels = deduped.slice(0, 50);

      for (const lvl of limitedLevels) {
        const line = series.createPriceLine({
          price: lvl,
          color: "#0b0b0b02",
          lineWidth: 1,
          lineStyle: 0,
          // Show ONLY axis label (right side). Do not set title to avoid pane-end label.
          axisLabelVisible: true,
          // title: undefined,
        });
        priceLinesRef.current.push(line);
      }
    };

    addCalibration();
  }, [candles, currentPrice]);

  return (
    <div className="sm:aspect-[859/531] aspect-[859/1050] w-full bg-[#004A7C] overflow-hidden rounded-[18px] p-4">
      <div
        ref={chartContainerRef}
        className="sm:aspect-[859/531] aspect-[859/1050] w-full bg-[#0f0f0f] rounded-[10px]"
      />
    </div>
  );
}
