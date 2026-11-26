"use client";

import { useEffect } from "react";
import { useTradeStore } from "@/store/tradeStore";
import { useTokenTradesStore } from "@/store/useTokenTradesStore";
import { io } from "socket.io-client";
import { env } from "@/lib/env";

export default function OcicatTradeFetcher() {
  useEffect(() => {
    if (!env.NEXT_PUBLIC_SOCKET_URL) return;
    const socket = io(env.NEXT_PUBLIC_SOCKET_URL, {
      reconnectionAttempts: 3,
      reconnectionDelay: 5000,
    });

    const ocicatStore = useTradeStore.getState();
    const tokenStore = useTokenTradesStore.getState();

    socket.on("transaction:history", (history) => {
      if (Array.isArray(history)) {
        const ocicatTrades = history.filter(
          (trade) => trade.source === "ocicat",
        );
        const tokenTrades = history.filter(
          (trade) => trade.source === "external",
        );

        ocicatStore.setTrades(ocicatTrades);
        ocicatStore.setLoaded(true);
        tokenStore.setTrades(tokenTrades);
      }
    });

    socket.on("transaction:new", (trade) => {
      if (trade && typeof trade === "object") {
        if (trade.source === "ocicat") {
          ocicatStore.addTrade(trade);
        } else {
          tokenStore.addTrade(trade);
        }
      }
    });

    return () => {
      // socket.disconnect();
    };
  }, []);

  return null;
}
