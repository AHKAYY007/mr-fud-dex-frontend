import { create } from "zustand";
import { TokenTrade } from "@/types/Trade";

interface TokenTradesState {
  trades: TokenTrade[];
  addTrade: (trade: TokenTrade) => void;
  setTrades: (trades: TokenTrade[]) => void;
  clearTrades: () => void;
}

export const useTokenTradesStore = create<TokenTradesState>((set) => ({
  trades: [],
  addTrade: (trade) =>
    set((state) => ({
      trades: [trade, ...state.trades].slice(0, 100), // keep latest 100
    })),
  setTrades: (trades) => set({ trades }),
  clearTrades: () => set({ trades: [] }),
}));
