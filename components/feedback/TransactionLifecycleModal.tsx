"use client";

import React from "react";
import { formatWalletAddress } from "@/lib/utils";

export type TxLifecycleStatus =
  "idle" | "awaiting_wallet" | "pending" | "confirmed" | "failed";

export interface TransactionLifecycleModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: TxLifecycleStatus;
  txHash?: string;
  errorMessage?: string;
  actionTitle?: string;
  sellAmount?: string;
  sellSymbol?: string;
  buyAmount?: string;
  buySymbol?: string;
  onRetry?: () => void;
}

export default function TransactionLifecycleModal({
  isOpen,
  onClose,
  status,
  txHash,
  errorMessage,
  actionTitle = "Token Swap",
  sellAmount,
  sellSymbol,
  buyAmount,
  buySymbol,
  onRetry,
}: TransactionLifecycleModalProps) {
  if (!isOpen || status === "idle") return null;

  const bscScanUrl = txHash ? `https://bscscan.com/tx/${txHash}` : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-[380px] bg-[#02183C] border border-white/10 rounded-[24px] p-6 shadow-2xl flex flex-col items-center text-center gap-5 relative overflow-hidden">
        {/* Glow backdrop behind modal */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-48 h-48 bg-[#00C3FE]/20 rounded-full blur-3xl pointer-events-none" />

        {/* 1. Awaiting Wallet Signature */}
        {status === "awaiting_wallet" && (
          <>
            <div className="w-16 h-16 rounded-full bg-[#00C3FE]/10 border border-[#00C3FE]/30 flex items-center justify-center animate-pulse">
              <svg
                className="w-8 h-8 text-[#00C3FE]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-bold text-white">
                Confirm in Wallet
              </h3>
              <p className="text-xs text-gray-400">
                Please proceed to sign and confirm the transaction in your
                connected wallet.
              </p>
            </div>
          </>
        )}

        {/* 2. Pending on Blockchain */}
        {status === "pending" && (
          <>
            <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center relative">
              <div className="w-8 h-8 rounded-full border-2 border-[#00C3FE] border-t-transparent animate-spin" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-bold text-white">
                Transaction Submitted
              </h3>
              <p className="text-xs text-gray-400">
                {sellAmount && buyAmount
                  ? `Swapping ${sellAmount} ${sellSymbol} for ${buyAmount} ${buySymbol}...`
                  : `${actionTitle} is being processed on BNB Smart Chain.`}
              </p>
            </div>
          </>
        )}

        {/* 3. Confirmed / Success */}
        {status === "confirmed" && (
          <>
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
              <svg
                className="w-8 h-8 text-emerald-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-bold text-white">
                Transaction Confirmed!
              </h3>
              <p className="text-xs text-gray-300">
                {sellAmount && buyAmount
                  ? `Successfully swapped ${sellAmount} ${sellSymbol} for ${buyAmount} ${buySymbol}`
                  : `Your ${actionTitle} has completed successfully.`}
              </p>
            </div>
          </>
        )}

        {/* 4. Failed / Reverted */}
        {status === "failed" && (
          <>
            <div className="w-16 h-16 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center">
              <svg
                className="w-8 h-8 text-red-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-bold text-white">
                Transaction Failed
              </h3>
              <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl max-w-[320px] break-words">
                {errorMessage ||
                  "The transaction was rejected or reverted by the EVM."}
              </p>
            </div>
          </>
        )}

        {/* Tx Hash Link */}
        {txHash && (
          <a
            href={bscScanUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-xs text-[#00C3FE] hover:underline bg-white/5 px-3 py-1.5 rounded-full border border-white/10 transition-colors"
          >
            <span>View on BscScan ({formatWalletAddress(txHash)})</span>
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        )}

        {/* Footer Actions */}
        <div className="w-full flex items-center gap-2 pt-2">
          {status === "failed" && onRetry && (
            <button
              onClick={onRetry}
              className="flex-1 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-all border border-white/10"
            >
              Try Again
            </button>
          )}

          {(status === "confirmed" || status === "failed") && (
            <button
              onClick={onClose}
              className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#AD46FF] to-[#00B8DB] text-white font-bold text-xs hover:opacity-90 active:scale-[0.98] transition-all shadow-lg"
            >
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
