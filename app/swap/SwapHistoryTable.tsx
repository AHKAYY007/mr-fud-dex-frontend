"use client";

import React from "react";
import { useAccount } from "wagmi";
import {
  useBackendSwapHistory,
  useDeleteBackendSwapRecord,
} from "@/web3/hooks/useBackendSwapHistory";
import TokenIcon from "@/components/TokenIcon";
import toast from "react-hot-toast";

interface SwapHistoryTableProps {
  onClose?: () => void;
}

function formatTimeAgo(timestamp: number) {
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
  onClose: _onClose,
}: SwapHistoryTableProps) {
  const { address } = useAccount();
  const { data: backendTransactions, isLoading } =
    useBackendSwapHistory(address);
  const { mutate: deleteRecord } = useDeleteBackendSwapRecord(address);
  const [deletingTxHash, setDeletingTxHash] = React.useState<string | null>(
    null,
  );

  const userTransactions = React.useMemo(() => {
    const list = backendTransactions || [];
    return [...list].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [backendTransactions]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Transaction hash copied to clipboard!");
  };

  const handleDelete = (txHash: string) => {
    if (!address || deletingTxHash) return;
    setDeletingTxHash(txHash);
    deleteRecord(
      { txHash, walletAddress: address, chainId: 56 },
      {
        onSettled: () => {
          setDeletingTxHash(null);
        },
      },
    );
  };

  return (
    <div className="w-full flex flex-col gap-2.5 animate-in fade-in duration-200">
      {/* Header Row */}
      <div className="flex items-center justify-between px-1">
        <span className="font-['Inter'] font-medium text-xs text-white">
          History
        </span>
      </div>

      {/* Transactions List */}
      {userTransactions.length === 0 ? (
        <div className="w-full bg-[#004A7C] rounded-[15px] p-6 flex flex-col items-center justify-center text-center gap-1.5 shadow-md">
          <span className="text-gray-300 text-xs">
            {isLoading
              ? "Loading transaction history..."
              : "No past swap transactions yet."}
          </span>
          {!address && (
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
            const isUnsuccessful =
              tx.status === "failed" || tx.status === "cancelled";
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
                      <TokenIcon
                        symbol={tx.sellTokenSymbol}
                        address={tx.sellTokenAddress}
                        size={35}
                      />
                    </div>
                    <div className="absolute left-[22px] top-0 z-10 border-2 border-[#004A7C] rounded-full">
                      <TokenIcon
                        symbol={tx.buyTokenSymbol}
                        address={tx.buyTokenAddress}
                        size={35}
                      />
                    </div>
                  </div>

                  {/* Token Swap Details */}
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold tracking-wide uppercase bg-[#2582C9]/30 text-[#87DDFF] border border-[#2582C9]/50">
                        {tx.type}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-medium ${
                          tx.status === "confirmed"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : isUnsuccessful
                              ? "bg-red-500/20 text-red-300 border border-red-500/30"
                              : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        }`}
                      >
                        <span
                          className={`w-1 h-1 rounded-full ${
                            tx.status === "confirmed"
                              ? "bg-emerald-400"
                              : isUnsuccessful
                                ? "bg-red-400"
                                : "bg-amber-400 animate-pulse"
                          }`}
                        />
                        <span className="capitalize">{tx.status}</span>
                      </span>
                    </div>

                    <span className="font-['Inter'] font-bold text-xs text-white leading-tight truncate">
                      {tx.sellAmount} {tx.sellTokenSymbol} → {tx.buyAmount}{" "}
                      {tx.buyTokenSymbol}
                    </span>

                    {rateStr && (
                      <span
                        className={`font-['Inter'] font-medium text-[9px] text-white leading-tight`}
                      >
                        1 {tx.sellTokenSymbol} ≈ {rateStr} {tx.buyTokenSymbol}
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

                    <button
                      type="button"
                      onClick={() => handleDelete(tx.txHash)}
                      disabled={deletingTxHash === tx.txHash}
                      title="Delete this transaction from history"
                      className="h-5 px-1.5 rounded-full bg-red-500/20 hover:bg-red-500/30 active:scale-95 flex items-center justify-center text-red-300 transition-all cursor-pointer font-['Inter'] text-[9px] font-medium disabled:opacity-50"
                    >
                      {deletingTxHash === tx.txHash ? "Deleting..." : "Delete"}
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
