"use client";
import { useEffect, useState } from "react";
import { fetchTokenTrades } from "@/lib/api/trades";
import { CONSTANTS } from "@/web3/config/constants";
import { useTokenTradesStore } from "@/store/useTokenTradesStore";


const OCICAT_CA = CONSTANTS.OCICAT_TOKEN_ADDRESS.toLowerCase();


type Trade = {
  hash?: string;
  txHash?: string;
  buyer?: string;
  seller?: string;
  wallet?: string;
  initiator?: string;
  amount?: number;
  amountInToken?: number;
  bnbAmount?: number;
  amountInChainCurrency?: number;
  action?: string;
  type?: string;
  time?: string;
  timestamp?: string;
  tokenAddress?: string;
};



function mergeAndSortTrades(existing: Trade[], incoming: Trade[]): Trade[] {
  const seen = new Set<string>();
  const combined = [...existing, ...incoming].filter((trade) => {
    if (!trade.txHash) return false;
    if (seen.has(trade.txHash)) return false;
    seen.add(trade.txHash);
    return true;
  });

  return combined.sort((a, b) => {
    const timeA = new Date(a.time || a.timestamp || "").getTime();
    const timeB = new Date(b.time || b.timestamp || "").getTime();
    return timeB - timeA; 
  });
}

export function useLoadTokenTrades(ca: string) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    async function loadTrades() {
      if (ca.toLowerCase() === OCICAT_CA) return;

      setIsRefreshing(true);
      const fetchedTrades = await fetchTokenTrades(ca);

      const formattedTrades = fetchedTrades.map(
        (trade: {
          txHash: string;
          amountInToken: number;
          amountInChainCurrency: number;
          timestamp: string;
          wallet: string;
          type: string;
        }) => ({
          txHash: trade.txHash,
          amountInToken: trade.amountInToken,
          amountInChainCurrency: trade.amountInChainCurrency,
          timestamp: trade.timestamp,
          wallet: trade.wallet,
          type: trade.type,
          tokenAddress: ca.toLowerCase(),
        })
      );

      const existingTrades = useTokenTradesStore.getState().trades;
      const merged = mergeAndSortTrades(existingTrades, formattedTrades);

      useTokenTradesStore.getState().setTrades(merged);
      setIsRefreshing(false);
    }

    loadTrades();
  }, [ca]);

  return { isRefreshing };
}
