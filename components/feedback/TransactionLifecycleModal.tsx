"use client";

import React, { useMemo, useEffect } from "react";
import { formatWalletAddress } from "@/lib/utils";

export type TxLifecycleStatus =
  | "idle"
  | "awaiting_wallet"
  | "submitting"
  | "pending"
  | "confirmed"
  | "failed";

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
  onIncreaseSlippageRetry?: () => void;
}

export function humanizeWeb3Error(err?: string, actionTitle?: string) {
  if (!err) {
    return {
      title: "Transaction Failed",
      explanation: "The transaction could not be processed on-chain.",
    };
  }

  const isLimit = actionTitle?.toLowerCase().includes("limit");
  const lower = err.toLowerCase();

  if (lower.includes("rejected") || lower.includes("denied")) {
    return {
      title: "Request Cancelled",
      explanation: "You declined or cancelled the confirmation in your wallet.",
    };
  }

  if (
    !isLimit &&
    (lower.includes("insufficient_output_amount") ||
      lower.includes("slippage") ||
      lower.includes("transfer_failed"))
  ) {
    return {
      title: "Price Moved Too Fast",
      explanation:
        "The market price shifted before the blockchain confirmed your trade. Increasing slippage tolerance will help it go through.",
      canIncreaseSlippage: true,
    };
  }

  if (
    lower.includes("insufficient funds") ||
    lower.includes("exceeds balance") ||
    lower.includes("gas required exceeds allowance")
  ) {
    return {
      title: "Insufficient BNB for Network Fee",
      explanation:
        "You need a small amount of BNB (~$0.05) in your wallet to cover the network gas fee.",
    };
  }

  if (
    lower.includes("allowance") ||
    lower.includes("transfer amount exceeds allowance") ||
    lower.includes("bep20: transfer amount exceeds allowance") ||
    lower.includes("transfer_from_failed")
  ) {
    return {
      title: "Approval Required",
      explanation:
        "Token spending was not approved for this router yet. Please approve the token before swapping.",
    };
  }

  if (lower.includes("is invalid") && lower.includes("address")) {
    return {
      title: "Invalid Contract Address",
      explanation: "The contract or recipient address checksum is invalid.",
    };
  }

  if (lower.includes("honeypot") || lower.includes("cannot sell all")) {
    return {
      title: "Token Transfer Blocked",
      explanation:
        "The token contract prevented the transfer or restricted trading.",
    };
  }

  if (
    lower.includes("openocean") ||
    lower.includes("limit-order") ||
    lower.includes("bad gateway")
  ) {
    return {
      title: "Limit Order Submission Issue",
      explanation: err.length > 250 ? `${err.slice(0, 250)}...` : err,
    };
  }

  return {
    title: "Transaction Failed",
    explanation: err.length > 250 ? `${err.slice(0, 250)}...` : err,
  };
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
  onIncreaseSlippageRetry,
}: TransactionLifecycleModalProps) {
  const parsedError = useMemo(
    () => humanizeWeb3Error(errorMessage, actionTitle),
    [errorMessage, actionTitle],
  );

  useEffect(() => {
    if (!isOpen || status === "idle") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, status, onClose]);

  // Auto-dismiss confirmed status after 4 seconds
  useEffect(() => {
    if (status === "confirmed") {
      const timer = setTimeout(() => {
        onClose();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [status, onClose]);

  if (!isOpen || status === "idle") return null;

  const bscScanUrl = txHash ? `https://bscscan.com/tx/${txHash}` : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4 animate-in fade-in duration-200 cursor-pointer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[380px] bg-[#02183C] border border-white/10 rounded-[24px] p-6 shadow-2xl flex flex-col items-center text-center gap-5 relative overflow-hidden select-text cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-gray-300 hover:text-white transition-all cursor-pointer border border-white/10"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>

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
                {actionTitle === "Limit Order"
                  ? "Please sign the limit order in your connected wallet."
                  : "Please approve the transaction in your connected wallet."}
              </p>
            </div>
          </>
        )}

        {/* 2. Submitting & Indexing Order */}
        {status === "submitting" && (
          <>
            <div className="w-16 h-16 rounded-full bg-[#AD46FF]/10 border border-[#AD46FF]/30 flex items-center justify-center relative">
              <div className="w-8 h-8 rounded-full border-2 border-[#AD46FF] border-t-transparent animate-spin" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-bold text-white">
                Submitting Order...
              </h3>
              <p className="text-xs text-gray-300">
                Signature confirmed! Registering and indexing your limit order
                on OpenOcean network...
              </p>
            </div>
          </>
        )}

        {/* 3. Pending on Blockchain */}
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
                  : `${actionTitle} is processing on BNB Smart Chain.`}
              </p>
            </div>
          </>
        )}

        {/* 4. Confirmed / Success */}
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
                {actionTitle === "Limit Order"
                  ? "Limit Order Placed!"
                  : "Transaction Confirmed!"}
              </h3>
              <p className="text-xs text-gray-300">
                {actionTitle === "Limit Order" && sellAmount && buyAmount
                  ? `Limit order to sell ${sellAmount} ${sellSymbol} for ${buyAmount} ${buySymbol} has been placed.`
                  : sellAmount && buyAmount
                    ? `Successfully swapped ${sellAmount} ${sellSymbol} for ${buyAmount} ${buySymbol}`
                    : `Your ${actionTitle} completed successfully.`}
              </p>
            </div>
          </>
        )}

        {/* 5. Failed / Reverted with Plain English Explanation */}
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
            <div className="flex flex-col gap-1.5">
              <h3 className="text-base font-bold text-white">
                {parsedError.title}
              </h3>
              <p className="text-xs text-red-200 bg-red-500/15 border border-red-500/30 p-3 rounded-xl max-w-[320px] leading-relaxed text-left">
                {parsedError.explanation}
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

        {/* Footer Actions with 1-Click Fixes */}
        <div className="w-full flex flex-col gap-2 pt-1">
          {status === "failed" &&
            parsedError.canIncreaseSlippage &&
            onIncreaseSlippageRetry && (
              <button
                onClick={onIncreaseSlippageRetry}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-black font-bold text-xs hover:opacity-90 active:scale-[0.98] transition-all shadow-md"
              >
                Increase Slippage to 1.0% & Retry
              </button>
            )}

          <div className="w-full flex items-center gap-2">
            {status === "awaiting_wallet" && (
              <button
                onClick={onClose}
                className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/20 text-gray-200 hover:text-white font-medium text-xs transition-all border border-white/10 cursor-pointer active:scale-[0.98]"
              >
                Cancel Request
              </button>
            )}

            {status === "failed" && onRetry && (
              <button
                onClick={onRetry}
                className="flex-1 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-all border border-white/10 cursor-pointer"
              >
                Try Again
              </button>
            )}

            {(status === "confirmed" || status === "failed") && (
              <button
                onClick={onClose}
                className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#AD46FF] to-[#00B8DB] text-white font-bold text-xs hover:opacity-90 active:scale-[0.98] transition-all shadow-lg cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
