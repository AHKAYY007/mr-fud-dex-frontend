import { useEffect } from "react";
import { useChartStore } from "@/store/chartStore";
import { loadChartData } from "@/app/functions/loadChartData";

export function useChartData(pairAddress: string, currentPrice: number) {
  const setCandles = useChartStore((state) => state.setCandles);

  useEffect(() => {
    loadChartData(pairAddress, currentPrice, setCandles);

    const interval = setInterval(() => {
      loadChartData(pairAddress, currentPrice, setCandles);
    }, 30_000);

    return () => clearInterval(interval);
  }, [pairAddress, setCandles, currentPrice]);
}
// pair address == tokenca
