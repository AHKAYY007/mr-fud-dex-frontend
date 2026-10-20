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
      transactions: [
        {
          id: "tx-sample-2",
          txHash:
            "0x5c4b3a2f1e0d9c8b7a6f5e4d3c2b1a0f9e9d4a8e2b7c6f1a5e3d2b0c9f8a7e6d",
          walletAddress: "all",
          type: "Wrap",
          sellTokenSymbol: "BNB",
          sellAmount: "1.0",
          buyTokenSymbol: "WBNB",
          buyAmount: "1.0",
          timestamp: Date.now() - 3600000 * 24,
          status: "confirmed",
        },
        {
          id: "tx-sample-figma",
          txHash:
            "0x9d4a8e2b7c6f1a5e3d2b0c9f8a7e6d5c4b3a2f1e0d9c8b7a6f5e4d3c2b1a0f9e",
          walletAddress: "all",
          type: "Swap",
          sellTokenSymbol: "BNB",
          sellAmount: "20",
          buyTokenSymbol: "USDC",
          buyAmount: "12,340",
          timestamp: Date.now() - 3600000 * 24 * 90,
          status: "confirmed",
          routeType: "PancakeSwap V2",
        },
      ],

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
      name: "mrfud-swap-history-v1",
    },
  ),
);
