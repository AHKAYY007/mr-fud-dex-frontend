"use client";

import React from "react";
import { useAccount } from "wagmi";
import { useSwapHistoryStore, SwapTransaction } from "@/store/swapHistoryStore";
import {
  BNB as BNBSvg,
  USDC as USDCSvg,
  ETH as ETHSvg,
  USDT as USDTSvg,
  DAI as DAISvg,
  XVS as XVSSvg,
} from "@/components/svgs";
import toast from "react-hot-toast";

interface SwapHistoryTableProps {
  onClose?: () => void;
  showTitle?: boolean;
}

function TokenIcon({ symbol, size = 35 }: { symbol: string; size?: number }) {
  const s = symbol.toUpperCase();
  const style = { width: `${size}px`, height: `${size}px` };

  if (s === "BNB" || s === "WBNB") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <BNBSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "USDC") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <USDCSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "ETH") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <ETHSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "USDT") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <USDTSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "DAI") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <DAISvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "XVS") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <XVSSvg className="w-full h-full rounded-full" />
      </div>
    );
  }

  return (
    <div
      style={style}
      className="rounded-full bg-gradient-to-br from-[#00C3FE] to-[#0077D3] flex items-center justify-center text-white text-[10px] font-bold shrink-0 uppercase shadow-sm"
    >
      {symbol.slice(0, 2)}
    </div>
  );
}

function formatTimeAgo(timestamp: number): string {
  if (!timestamp) return "Just now";
  const diffMs = Date.now() - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} mths ago`;
  return new Date(timestamp).toLocaleDateString();
}

export default function SwapHistoryTable({
  onClose,
  showTitle = false,
}: SwapHistoryTableProps) {
  const { address, isConnected } = useAccount();
  const transactions = useSwapHistoryStore((state) => state.transactions);
  const clearTransactions = useSwapHistoryStore(
    (state) => state.clearTransactions,
  );

  const userTransactions = React.useMemo(() => {
    if (!address) return transactions || [];
    const normalized = address.toLowerCase();
    return (transactions || []).filter(
      (t) =>
        t.walletAddress === "all" ||
        t.walletAddress.toLowerCase() === normalized,
    );
  }, [transactions, address]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Transaction hash copied to clipboard!");
  };

  const shareOrOpenTx = (txHash: string) => {
    const url = `https://bscscan.com/tx/${txHash}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator
        .share({
          title: "Mr. FUD Swap Transaction",
          text: `Check out my transaction on BscScan: ${url}`,
          url,
        })
        .catch(() => {
          window.open(url, "_blank", "noopener,noreferrer");
        });
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="w-full flex flex-col gap-2.5 animate-in fade-in duration-200">
      {/* 1. Header: Matching LimitOrdersTable */}
      {showTitle && (
        <div className="w-full flex items-center justify-between py-1">
          <span className="font-['Geist'] text-white text-base md:text-lg font-medium">
            Your Swap history
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-[#38B9FF] hover:text-white transition-colors cursor-pointer p-1"
            title={onClose ? "Close swap history" : "Toggle swap history"}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 9L12 15L18 9" />
            </svg>
          </button>
        </div>
      )}

      {/* Header Row */}
      <div className="flex items-center justify-between px-1">
        <span className="font-['Inter'] font-medium text-xs text-white">
          History
        </span>
        <div className="flex items-center gap-2">
          {userTransactions.length > 0 && (
            <button
              onClick={() => {
                if (
                  confirm("Are you sure you want to clear your swap history?")
                ) {
                  clearTransactions();
                  toast.success("Swap history cleared");
                }
              }}
              className="text-[10px] text-gray-400 hover:text-red-400 transition-colors"
            >
              Clear
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-gray-300 hover:text-white transition-colors text-xs"
              title="Close history"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Transactions List */}
      {userTransactions.length === 0 ? (
        <div className="w-full bg-[#004A7C] rounded-[15px] p-6 flex flex-col items-center justify-center text-center gap-1.5 shadow-md">
          <span className="text-gray-300 text-xs">
            No past swap transactions recorded on this device yet.
          </span>
          {!isConnected && (
            <span className="text-[11px] text-gray-400">
              Connect your wallet to execute swaps and view records.
            </span>
          )}
        </div>
      ) : (
        <div className="w-full flex flex-col gap-2.5">
          {userTransactions.map((tx) => {
            const parsedSell = parseFloat(tx.sellAmount);
            const parsedBuy = parseFloat(tx.buyAmount);
            let rateStr = "";
            if (!isNaN(parsedSell) && parsedSell > 0 && !isNaN(parsedBuy)) {
              const rate = parsedBuy / parsedSell;
              rateStr =
                rate >= 1
                  ? rate.toLocaleString(undefined, { maximumFractionDigits: 4 })
                  : rate.toPrecision(4);
            }

            return (
              <div
                key={tx.id || tx.txHash}
                className="w-full bg-[#004A7C] rounded-[15px] p-[16px_20px] flex items-center justify-between gap-3 shadow-md hover:bg-[#005187] transition-all"
              >
                {/* Left side: Overlapping Token Icons & Amounts */}
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Overlapping Token Circles */}
                  <div className="relative w-[57px] h-[35px] shrink-0">
                    <div className="absolute left-0 top-0 z-0">
                      <TokenIcon symbol={tx.sellTokenSymbol} size={35} />
                    </div>
                    <div className="absolute left-[22px] top-0 z-10 border-2 border-[#004A7C] rounded-full">
                      <TokenIcon symbol={tx.buyTokenSymbol} size={35} />
                    </div>
                  </div>

                  {/* Token Swap Details */}
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-['Inter'] font-bold text-xs text-white leading-tight truncate">
                      {tx.sellAmount} {tx.sellTokenSymbol} → {tx.buyAmount}{" "}
                      {tx.buyTokenSymbol}
                    </span>
                    {rateStr ? (
                      <span className="font-['Inter'] font-medium text-[9px] text-[#38B9FF] leading-tight">
                        1 {tx.sellTokenSymbol} ≈ {rateStr} {tx.buyTokenSymbol}
                      </span>
                    ) : (
                      <span className="font-['Inter'] font-medium text-[9px] text-[#38B9FF] leading-tight">
                        {tx.type} • {tx.status}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right side: Time Ago, BscScan URL Link, and Copy Button */}
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="font-['Inter'] font-normal text-[10px] text-[#87DDFF] leading-tight">
                    {formatTimeAgo(tx.timestamp)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {/* BscScan Transaction URL Link */}
                    <a
                      href={`https://bscscan.com/tx/${tx.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="View transaction on BscScan"
                      className="h-5 px-1.5 rounded-full bg-[#2582C9] hover:bg-[#2e91db] active:scale-95 flex items-center gap-1 text-[#00C3FE] hover:text-white transition-all cursor-pointer font-['Inter'] text-[9px] font-medium"
                    >
                      <span>
                        {tx.txHash
                          ? `${tx.txHash.slice(0, 4)}...${tx.txHash.slice(-3)}`
                          : "View"}
                      </span>
                      <svg
                        width="9"
                        height="9"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </a>

                    {/* Copy Hash Button */}
                    <button
                      type="button"
                      onClick={() => copyToClipboard(tx.txHash)}
                      title="Copy transaction hash"
                      className="w-5 h-5 rounded-full bg-[#2582C9] hover:bg-[#2e91db] active:scale-95 flex items-center justify-center text-[#00C3FE] hover:text-white transition-all cursor-pointer"
                    >
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect
                          x="9"
                          y="9"
                          width="13"
                          height="13"
                          rx="2"
                          ry="2"
                        />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
