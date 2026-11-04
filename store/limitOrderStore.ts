"use client";

import { create } from "zustand";

export interface LimitOrder {
  id: string;
  orderId?: number;
  walletAddress: string;
  orderType: "Limit Sell" | "Limit Buy";
  priceType?: "cap" | "market";
  sellTokenSymbol: string;
  sellTokenAddress?: string;
  buyTokenSymbol: string;
  buyTokenAddress?: string;
  sellAmount: string;
  buyAmount: string;
  targetPrice: string;
  targetPriceType?: "price" | "marketCap";
  targetTokenSymbol?: string;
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
  removeOrder: (id: string) => void;
  updateOrderPrice: (id: string, newTargetPrice: string) => void;
  getOrdersByWallet: (walletAddress?: string) => LimitOrder[];
}

export const useLimitOrderStore = create<LimitOrderState>((set, get) => ({
  orders: [],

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

  removeOrder: (id: string) => {
    set((state) => ({
      orders: state.orders.filter((o) => o.id !== id),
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
}));
