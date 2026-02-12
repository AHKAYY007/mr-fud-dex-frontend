"use client";

import { useEffect } from "react";
import { useTradeStore } from "@/store/tradeStore";
import { useTokenTradesStore } from "@/store/useTokenTradesStore";
import { CONSTANTS } from "@/web3/config/constants";
import { io } from "socket.io-client";

const OCICAT_CA = CONSTANTS.OCICAT_TOKEN_ADDRESS.toLowerCase();
const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;

export default function OcicatTradeFetcher() {
  useEffect(() => {
    const socket = io(`${socketUrl}`);

    const ocicatStore = useTradeStore.getState();
    const tokenStore = useTokenTradesStore.getState();

    socket.on("transaction:history", (history) => {
      if (Array.isArray(history)) {
        const ocicatTrades = history.filter(
          (trade) => trade.source === "ocicat"
        );
        const tokenTrades = history.filter(
          (trade) => trade.source === "external"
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
