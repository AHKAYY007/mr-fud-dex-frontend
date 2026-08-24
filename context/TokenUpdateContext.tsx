"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { createContext, useContext, ReactNode, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useChartStore } from "@/store/chartStore";
import { useTokenTradesStore } from "@/store/useTokenTradesStore";
import { useHoldersStore } from "@/store/holdersStore";
import { fetchTokenTrades } from "@/lib/api/trades";
import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";
import { loadChartData } from "@/lib/utils/loadChartData";
import { getWalletBalances } from "@/web3/utils/getWalletBalances";
import { Candle, TokenTrade } from "@/types/Trade";

// Define proper types for trade data
interface FormattedTrade {
  txHash?: string;
  amountInToken?: number;
  amountInChainCurrency?: number;
  timestamp?: string;
  wallet?: string;
  type?: "buy" | "sell" | string;
  tokenAddress?: string;
}

// Extend window interface for graduation card refresh
declare global {
  interface Window {
    refreshGraduationCard?: () => void;
  }
}

interface TokenUpdateContextType {
  triggerTokenUpdate: (
    tokenAddress: string,
    curveAddress: string,
    currentPrice: number,
  ) => Promise<void>;
  updateTradesTable: (tokenAddress: string) => Promise<void>;
  updateChart: (
    tokenAddress: string,
    curveAddress: string,
    currentPrice: number,
  ) => Promise<void>;
  updateGraduationStatus: (
    tokenAddress: string,
    curveAddress: string,
  ) => Promise<void>;
  updateTopHolders: (
    tokenAddress: string,
    curveAddress: string,
  ) => Promise<void>;
}

const TokenUpdateContext = createContext<TokenUpdateContextType | undefined>(
  undefined,
);

export const TokenUpdateProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const setCandles = useChartStore((state) => state.setCandles);

  // Update trades table
  const updateTradesTable = useCallback(async (tokenAddress: string) => {
    try {
      console.log("🔄 Updating trades table for:", tokenAddress);

      const fetchedTrades = await fetchTokenTrades(tokenAddress);
      const formattedTrades: FormattedTrade[] = fetchedTrades.map(
        (trade: TokenTrade): FormattedTrade => ({
          txHash: trade.txHash || "",
          amountInToken: trade.amountInToken || 0,
          amountInChainCurrency: trade.amountInChainCurrency || 0,
          timestamp: trade.timestamp || "",
          wallet: trade.wallet || "",
          type: trade.type || "",
          tokenAddress: (trade.tokenAddress || tokenAddress).toLowerCase(),
        }),
      );

      // Update trades store
      const existingTrades = useTokenTradesStore.getState().trades;
      const merged = mergeAndSortTrades(existingTrades, formattedTrades);
      useTokenTradesStore.getState().setTrades(merged);

      console.log("✅ Trades table updated");
    } catch (error) {
      console.error("❌ Failed to update trades table:", error);
    }
  }, []);

  // Update chart data
  const updateChart = useCallback(
    async (
      tokenAddress: string,
      curveAddress: string,
      currentPrice: number,
    ) => {
      try {
        console.log("📈 Updating chart for:", tokenAddress);

        await loadChartData(tokenAddress, currentPrice, setCandles);

        console.log("✅ Chart updated");
      } catch (error) {
        console.error("❌ Failed to update chart:", error);
      }
    },
    [setCandles],
  );

  // Update graduation status and price
  const updateGraduationStatus = useCallback(
    async (tokenAddress: string, curveAddress: string) => {
      try {
        console.log("🎓 Updating graduation status for:", tokenAddress);

        const bnbPrice = await getBNBPrice();
        const nextPrice = await fetchTokenPriceInUSD(
          curveAddress as `0x${string}`,
          bnbPrice,
        );

        // Invalidate relevant queries to trigger re-fetch
        queryClient.invalidateQueries({ queryKey: ["token", tokenAddress] });
        queryClient.invalidateQueries({
          queryKey: ["hasGraduated", curveAddress],
        });

        // Optional: Trigger immediate graduation card refresh if available
        if (typeof window !== "undefined" && window.refreshGraduationCard) {
          window.refreshGraduationCard();
        }

        console.log("✅ Graduation status updated");
      } catch (error) {
        console.error("❌ Failed to update graduation status:", error);
      }
    },
    [queryClient],
  );

  // Update top holders data
  const updateTopHolders = useCallback(
    async (tokenAddress: string, curveAddress: string) => {
      try {
        console.log("👥 Updating top holders for:", tokenAddress);

        // Fetch trades to get unique wallets
        const trades = await fetchTokenTrades(tokenAddress);
        const uniqueWallets: string[] = Array.from(
          new Set(
            trades
              .map((t: TokenTrade) => t.wallet)
              .filter((w: string): w is string => typeof w === "string"),
          ),
        );

        // Ensure Curve Address is first and not duplicated
        const otherWallets = uniqueWallets.filter(
          (w) => w && w.toLowerCase() !== curveAddress.toLowerCase(),
        );
        const walletsToCheck: string[] = [curveAddress, ...otherWallets];

        // Fetch balances for all wallets
        const results = await getWalletBalances(
          walletsToCheck,
          tokenAddress as `0x${string}`,
        );

        const totalSupply = 1_000_000_000;
        const balances = results.map((r, i) => ({
          address: walletsToCheck[i],
          value: r.balance.toString(),
          percent: (r.balance / totalSupply) * 100,
        }));

        // Filter out zero balances except Curve
        const filtered = balances.filter(
          (b) =>
            parseFloat(b.value) > 0 ||
            b.address.toLowerCase() === curveAddress.toLowerCase(),
        );

        // Sort: Curve first, then by percent descending
        const curveEntry = filtered.find(
          (b) => b.address.toLowerCase() === curveAddress.toLowerCase(),
        );
        const others = filtered
          .filter((b) => b.address.toLowerCase() !== curveAddress.toLowerCase())
          .sort((a, b) => b.percent - a.percent);

        const sorted = curveEntry ? [curveEntry, ...others] : others;

        // Update holders store (for non-OCICAT tokens)
        useHoldersStore.getState().setHolders(sorted);

        console.log("✅ Top holders updated");
      } catch (error) {
        console.error("❌ Failed to update top holders:", error);
      }
    },
    [],
  );

  // Comprehensive token update after trade
  const triggerTokenUpdate = useCallback(
    async (
      tokenAddress: string,
      curveAddress: string,
      currentPrice: number,
    ) => {
      console.log("🚀 Triggering comprehensive token update after trade");

      try {
        // Update all components in parallel for better performance
        await Promise.all([
          updateTradesTable(tokenAddress),
          updateChart(tokenAddress, curveAddress, currentPrice),
          updateGraduationStatus(tokenAddress, curveAddress),
          updateTopHolders(tokenAddress, curveAddress),
        ]);

        console.log("✅ All token components updated successfully");
      } catch (error) {
        console.error("❌ Failed to update token components:", error);
      }
    },
    [updateTradesTable, updateChart, updateGraduationStatus, updateTopHolders],
  );

  return (
    <TokenUpdateContext.Provider
      value={{
        triggerTokenUpdate,
        updateTradesTable,
        updateChart,
        updateGraduationStatus,
        updateTopHolders,
      }}
    >
      {children}
    </TokenUpdateContext.Provider>
  );
};

export const useTokenUpdate = () => {
  const context = useContext(TokenUpdateContext);
  if (context === undefined) {
    throw new Error("useTokenUpdate must be used within TokenUpdateProvider");
  }
  return context;
};

// Helper function to merge and sort trades (from tradesTable.tsx)
function mergeAndSortTrades(
  existing: FormattedTrade[],
  newTrades: FormattedTrade[],
) {
  const all = [...existing, ...newTrades];
  const unique = all.filter(
    (trade, index, self) =>
      index === self.findIndex((t) => t.txHash === trade.txHash),
  );
  return unique.sort((a, b) => {
    const dateA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const dateB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return dateB - dateA;
  });
}
