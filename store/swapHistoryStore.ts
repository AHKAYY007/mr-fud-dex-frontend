"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface SwapTransaction {
  id: string;
  txHash: string;
  walletAddress: string;
  type: "Swap" | "Wrap" | "Unwrap";
  sellTokenSymbol: string;
  sellAmount: string;
  buyTokenSymbol: string;
  buyAmount: string;
  timestamp: number;
  status: "confirmed" | "failed" | "pending";
  routeType?: string;
}

interface SwapHistoryState {
  transactions: SwapTransaction[];
  addTransaction: (tx: Omit<SwapTransaction, "id"> & { id?: string }) => void;
  clearTransactions: () => void;
  getTransactionsByWallet: (walletAddress?: string) => SwapTransaction[];
}

export const useSwapHistoryStore = create<SwapHistoryState>()(
  persist(
    (set, get) => ({
      transactions: [],

      addTransaction: (txData) => {
        const newTx: SwapTransaction = {
          ...txData,
          id:
            txData.id ||
            txData.txHash ||
            `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        };
        set((state) => {
          const exists = state.transactions.some(
            (t) => t.txHash.toLowerCase() === newTx.txHash.toLowerCase(),
          );
          if (exists) {
            return {
              transactions: state.transactions.map((t) =>
                t.txHash.toLowerCase() === newTx.txHash.toLowerCase()
                  ? { ...t, ...newTx }
                  : t,
              ),
            };
          }
          return { transactions: [newTx, ...state.transactions] };
        });
      },

      clearTransactions: () => set({ transactions: [] }),

      getTransactionsByWallet: (walletAddress?: string) => {
        if (!walletAddress) return get().transactions;
        const normalized = walletAddress.toLowerCase();
        return get().transactions.filter(
          (t) =>
            t.walletAddress === "all" ||
            t.walletAddress.toLowerCase() === normalized,
        );
      },
    }),
    {
      name: "mrfud-swap-history-v2",
    },
  ),
);
