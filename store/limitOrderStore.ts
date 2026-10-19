"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface LimitOrder {
  id: string;
  walletAddress: string;
  orderType: "Limit Sell" | "Limit Buy";
  priceType?: "cap" | "market";
  sellTokenSymbol: string;
  buyTokenSymbol: string;
  sellAmount: string;
  buyAmount: string;
  targetPrice: string;
  stopLossPrice?: string;
  takeProfitPrice?: string;
  expiry: string;
  status: "open" | "filled" | "cancelled" | "expired";
  createdAt: number;
  txHash?: string;
  signature?: string;
  orderHash?: string;
}

interface LimitOrderState {
  orders: LimitOrder[];
  addOrder: (
    order: Omit<LimitOrder, "id" | "createdAt" | "status">,
  ) => LimitOrder;
  cancelOrder: (id: string) => void;
  updateOrderPrice: (id: string, newTargetPrice: string) => void;
  getOrdersByWallet: (walletAddress?: string) => LimitOrder[];
}

export const useLimitOrderStore = create<LimitOrderState>()(
  persist(
    (set, get) => ({
      orders: [
        {
          id: "order-sample-1",
          walletAddress: "all",
          orderType: "Limit Sell",
          sellTokenSymbol: "BNB",
          buyTokenSymbol: "USDC",
          sellAmount: "878.7898",
          buyAmount: "878,898.7898",
          targetPrice: "1000.12",
          expiry: "7 days",
          status: "open",
          createdAt: Date.now() - 3600000 * 5,
          txHash:
            "0x3a4b9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b",
          orderHash:
            "0x3a4b9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b",
        },
        {
          id: "order-sample-2",
          walletAddress: "all",
          orderType: "Limit Sell",
          sellTokenSymbol: "BNB",
          buyTokenSymbol: "USDC",
          sellAmount: "878.7898",
          buyAmount: "878,898.7898",
          targetPrice: "550",
          expiry: "14 days",
          status: "filled",
          createdAt: new Date("2026-05-30T08:34:22+01:00").getTime(),
          txHash:
            "0x7f8e9d0c1b2a3f4e5d6c7b8a9f0e1d2c3b4a5f6e7d8c9b0a1f2e3d4c5b6a7f8e",
          orderHash:
            "0x7f8e9d0c1b2a3f4e5d6c7b8a9f0e1d2c3b4a5f6e7d8c9b0a1f2e3d4c5b6a7f8e",
        },
      ],

      addOrder: (orderData) => {
        const newOrder: LimitOrder = {
          ...orderData,
          id: `order-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          status: "open",
          createdAt: Date.now(),
        };
        set((state) => ({ orders: [newOrder, ...state.orders] }));
        return newOrder;
      },

      cancelOrder: (id: string) => {
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === id ? { ...o, status: "cancelled" } : o,
          ),
        }));
      },

      updateOrderPrice: (id: string, newTargetPrice: string) => {
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === id ? { ...o, targetPrice: newTargetPrice } : o,
          ),
        }));
      },

      getOrdersByWallet: (walletAddress?: string) => {
        if (!walletAddress) return get().orders;
        const normalized = walletAddress.toLowerCase();
        return get().orders.filter(
          (o) =>
            o.walletAddress === "all" ||
            o.walletAddress.toLowerCase() === normalized,
        );
      },
    }),
    {
      name: "mrfud-limit-orders-v1",
    },
  ),
);
