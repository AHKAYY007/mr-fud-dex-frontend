import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import SmartImage from "@/components/ui/SmartImage";
import { formatWalletAddress, formatToTwoDecimalsRoundedUp } from "@/lib/utils";
import { io } from "socket.io-client";
import { env } from "@/lib/env";

type Trade = {
  hash: string;
  time: string;
  buyer: string;
  seller: string;
  amount: number;
  bnbAmount: number;
  action: "buy" | "sell";
  source: "external" | "ocicat";
  ticker: string;
  image: string;
};

export default function TradeNotification() {
  const [currentTrade, setCurrentTrade] = useState<Trade | null>(null);

  useEffect(() => {
    if (!env.NEXT_PUBLIC_SOCKET_URL) return;
    const socket = io(env.NEXT_PUBLIC_SOCKET_URL, {
      reconnectionAttempts: 3,
      reconnectionDelay: 5000,
    });

    const handleNewTrade = (trade: Trade) => {
      const normalized: Trade = {
        hash: trade.hash ?? "unknown",
        time: trade.time ?? new Date().toISOString(),
        buyer: trade.buyer ?? "unknown",
        seller: trade.seller ?? "",
        amount: trade.amount ?? 0,
        bnbAmount: trade.bnbAmount ?? 0,
        action: trade.action ?? "buy",
        source: trade.source ?? "external",
        ticker: trade.ticker ?? "OCICAT",
        image: trade.image ?? "/ocicat.png",
      };

      setCurrentTrade(normalized);

      setTimeout(() => {
        setCurrentTrade(null);
      }, 5000);
    };

    socket.on("transaction:new", handleNewTrade);
    socket.on("trades", handleNewTrade);

    return () => {
      socket.off("transaction:new", handleNewTrade);
      socket.off("trades", handleNewTrade);
      socket.disconnect();
    };
  }, []);

  if (!currentTrade) return null;

  const isBuy = currentTrade.action === "buy";

  return (
    <div className="w-full text-white text-[8px] sm:text-sm z-50 px-4 py-2 mb-2 rounded-md">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentTrade.hash}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="flex items-center justify-center sm:space-x-4 space-x-2 font-medium w-fit mx-auto p-2 rounded-[10px] animate-blink"
          style={{
            animation: "blinkBackground 3s infinite",
          }}
        >
          <span className="relative rounded-full h-10 w-10 overflow-hidden flex items-center justify-center">
            <SmartImage
              src={currentTrade.image}
              alt={currentTrade.ticker || "Token Image"}
              layout="fill" // Ensures the image fills its container
              objectFit="cover" // Prevents distortion while filling
              quality={10} // Lower quality for faster load
              priority // Forces preload for faster rendering
            />
          </span>
          <span
            className={`font-medium ${
              isBuy ? "text-[#67C94D]" : "text-[#FA3C39]"
            }`}
          >
            {isBuy ? "BUY" : "SELL"}
          </span>
          <span className="font-medium">
            {formatToTwoDecimalsRoundedUp(currentTrade.amount)}{" "}
            {currentTrade.ticker}
          </span>
          <span className="text-[#87DDFF]">for</span>
          <span>
            {formatToTwoDecimalsRoundedUp(currentTrade.bnbAmount)} BNB
          </span>
          <span
            className={`${
              isBuy ? "bg-[#67C94D]" : "bg-[#FA3C39]"
            } text-white p-1.5 sm:p-2.5 rounded-md sm:text-xs font-normal`}
          >
            {formatWalletAddress(currentTrade.buyer)}
          </span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
