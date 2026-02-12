import { create } from "zustand";

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}


interface ChartState {
  candles: Candle[];
  setCandles: (candles: Candle[]) => void;
}

export const useChartStore = create<ChartState>((set) => ({
  candles: [],
  setCandles: (candles) => set({ candles }),
}));
