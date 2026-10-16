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
          buyTokenSymbol: "USDT",
          sellAmount: "0.5",
          buyAmount: "340.00",
          targetPrice: "680.00",
          expiry: "7 days",
          status: "open",
          createdAt: Date.now() - 3600000 * 5,
        },
        {
          id: "order-sample-2",
          walletAddress: "all",
          orderType: "Limit Sell",
          sellTokenSymbol: "OCICAT",
          buyTokenSymbol: "BNB",
          sellAmount: "1000000",
          buyAmount: "1.25",
          targetPrice: "0.00000125",
          expiry: "14 days",
          status: "filled",
          createdAt: Date.now() - 3600000 * 48,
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
