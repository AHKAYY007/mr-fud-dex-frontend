"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import Image from "next/image";
import { useTradeStore } from "@/store/tradeStore";
import { useTokenTradesStore } from "@/store/useTokenTradesStore";
import { AnimatePresence, motion } from "framer-motion";
import { CONSTANTS } from "@/web3/config/constants";
import { formatToTwoDecimalsRoundedUp } from "@/lib/utils";
import { fetchTokenTrades } from "@/lib/api/trades";


const OCICAT_CA = CONSTANTS.OCICAT_TOKEN_ADDRESS.toLowerCase();

interface TradeTableProps {
  token: string;
  ca: string;
  tokenId?: string;
}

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

function formatAddress(address?: string): string {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "—";
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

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





export default function TradesTable({ token, ca }: TradeTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const ocicatTrades = useTradeStore((state) => state.trades);
  const tokenTrades = useTokenTradesStore((state) => state.trades);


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

    // Merge with existing trades
    const existingTrades = useTokenTradesStore.getState().trades;
    const merged = mergeAndSortTrades(existingTrades, formattedTrades);

    // Update store
    useTokenTradesStore.getState().setTrades(merged);
    setIsRefreshing(false);
  }

  loadTrades();

  
}, [ca]);



  const visibleTrades: Trade[] = useMemo(() => {
    const lowerCA = ca.toLowerCase();
    if (lowerCA === OCICAT_CA) {
      return ocicatTrades.filter((trade) => trade.source === "ocicat");
    }
    return tokenTrades.filter(
      (trade) => trade.tokenAddress?.toLowerCase() === lowerCA
    );
  }, [ca, ocicatTrades, tokenTrades]);

  const refetchTrades = async () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  useEffect(() => {
    if (ca.toLowerCase() === OCICAT_CA) {
      refetchTrades();
    }
  }, [ca]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let startY = 0;
    let isPulled = false;

    const onStart = (y: number) => {
      if (el.scrollTop === 0) {
        startY = y;
        isPulled = true;
        setIsDragging(true);
      }
    };

    const onMove = (y: number) => {
      if (!isPulled) return;
      if (y - startY > 60) {
        refetchTrades();
        isPulled = false;
      }
    };

    const onEnd = () => {
      isPulled = false;
      setIsDragging(false);
    };

    el.addEventListener("mousedown", (e) => onStart(e.clientY));
    el.addEventListener("mousemove", (e) => onMove(e.clientY));
    el.addEventListener("mouseup", onEnd);
    el.addEventListener("touchstart", (e) => onStart(e.touches[0].clientY));
    el.addEventListener("touchmove", (e) => onMove(e.touches[0].clientY));
    el.addEventListener("touchend", onEnd);

    return () => {
      el.removeEventListener("mousedown", (e) => onStart(e.clientY));
      el.removeEventListener("mousemove", (e) => onMove(e.clientY));
      el.removeEventListener("mouseup", onEnd);
      el.removeEventListener("touchstart", (e) =>
        onStart(e.touches[0].clientY)
      );
      el.removeEventListener("touchmove", (e) => onMove(e.touches[0].clientY));
      el.removeEventListener("touchend", onEnd);
    };
  }, []);

  return (
    <div className="w-full box-bg rounded-[18px] text-white h-fit max-h-[calc(100vh-6rem)] flex flex-col">
      <div
        ref={scrollRef}
        className={`flex-1 overflow-y-auto px-4 md:px-6 pb-6 ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        {isRefreshing && (
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="flex justify-center items-center py-2"
          >
            <div className="h-5 w-5 border-4 border-blue-400 border-t-transparent rounded-full animate-spin" />
          </motion.div>
        )}

        <table className="min-w-[600px] w-full table-auto border-collapse">
          <thead className="sticky top-0 box-bg z-10">
            <tr className="text-xs font-semibold text-[#FFFFFF]">
              <th className="text-left min-w-[160px] px-3 pb-4 pt-6">Trader</th>
              <th className="text-left min-w-[100px] px-3 pb-4 pt-6">Action</th>
              <th className="text-left min-w-[80px] px-3 pb-4 pt-6">BNB</th>
              <th className="text-left whitespace-nowrap px-3 pb-4 pt-6 min-w-[100px]">
                ${token}
              </th>
              <th className="text-left min-w-[200px] px-3 pb-4 pt-6">Date</th>
              <th className="text-left min-w-[40px] px-3 pb-4 pt-6">Tx</th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {visibleTrades.map((trade, idx) => {
                const traderAddress =
                  trade.buyer ??
                  trade.seller ??
                  trade.wallet ??
                  trade.initiator ??
                  "";
                const action = trade.action ?? trade.type ?? "buy";
                const bnbAmount =
                  trade.bnbAmount ?? trade.amountInChainCurrency ?? 0;
                const tokenAmount =
                  trade.amount ?? trade.amountInToken ?? 0;
                const timestamp = trade.time ?? trade.timestamp ?? "";
                const txHash = trade.hash ?? trade.txHash ?? "unknown";

                const RowComponent = motion.tr;

                return (
                  <RowComponent
                    key={`${txHash}-${timestamp}`}
                    initial={idx === 0 ? { opacity: 0, y: 10 } : undefined}
                    animate={idx === 0 ? { opacity: 1, y: 0 } : undefined}
                    exit={idx === 0 ? { opacity: 0, y: 10 } : undefined}
                    transition={idx === 0 ? { duration: 0.4 } : undefined}
                    className="border-t border-t-[#38B9FF] text-xs font-semibold transition-class"
                  >
                    <td className="py-4 px-3 text-[#87DDFF] font-normal">
                      <div className="flex items-center justify-start gap-2">
                        <span className="relative h-5 w-5 flex items-center justify-center">
                          <Image
                            alt=""
                            src={"/Blue cat 2 1.png"}
                            layout="fill"
                            objectFit="contain"
                            objectPosition="center"
                            priority
                          />
                        </span>
                        {formatAddress(traderAddress)}
                      </div>
                    </td>
                    <td
                      className={`py-4 px-3 font-semibold ${
                        action === "buy" ? "text-[#4ADE80]" : "text-[#D92C2A]"
                      }`}
                    >
                      {action === "buy" ? "Buy" : "Sell"}
                    </td>
                    <td className="py-4 px-3 text-left">
                      {formatToTwoDecimalsRoundedUp(bnbAmount)}
                    </td>
                    <td className="py-4 px-3 text-left">
                      {tokenAmount.toLocaleString()}
                    </td>
                    <td className="py-4 px-3">{formatDate(timestamp)}</td>
                    <td className="py-4 px-3">
                      <a
                                                href={`https://bscscan.com/tx/${txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative h-7 w-7 flex items-center justify-center cursor-pointer"
                      >
                        <Image
                          src="/Frame 75.png"
                          alt="Tx"
                          layout="fill"
                          objectFit="contain"
                          objectPosition="center"
                          priority
                        />
                      </a>
                    </td>
                  </RowComponent>
                );
              })}
            </AnimatePresence>

            {visibleTrades.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-6 text-center text-sm text-gray-400"
                >
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
