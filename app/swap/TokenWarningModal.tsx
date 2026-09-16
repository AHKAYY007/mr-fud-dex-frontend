"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { formatWalletAddress } from "@/lib/utils";
import { TokenItem } from "@/app/swap/TokenSelectorModal";

interface TokenWarningModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (token: TokenItem) => void;
  token: TokenItem | null;
  reason: "unverified" | "low_liquidity" | "both" | "security_risk";
  risks?: string[];
}

export default function TokenWarningModal({
  isOpen,
  onClose,
  onConfirm,
  token,
  reason,
  risks = [],
}: TokenWarningModalProps) {
  const [hasAcknowledged, setHasAcknowledged] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !token) return null;

  const isUnverified = reason === "unverified" || reason === "both";
  const isLowLiquidity = reason === "low_liquidity" || reason === "both";
  const isSecurityRisk = reason === "security_risk" || risks.length > 0;

  const handleProceed = () => {
    if (hasAcknowledged) {
      onConfirm(token);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200 cursor-pointer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] bg-[#02183C] border border-amber-500/30 rounded-[24px] p-6 shadow-2xl flex flex-col gap-4 relative overflow-hidden text-left cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow backdrop */}
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-48 h-48 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Warning Icon & Title */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
            <svg
              className="w-6 h-6 text-amber-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              {isSecurityRisk
                ? "GoPlus Security Alert"
                : isUnverified && isLowLiquidity
                  ? "Unverified & Low Liquidity Token"
                  : isUnverified
                    ? "Unverified Custom Token"
                    : "Low Liquidity Warning"}
            </h3>
            <span className="text-xs text-amber-400 font-medium">
              Trade with extreme caution
            </span>
          </div>
        </div>

        {/* Token Details Card */}
        <div className="w-full bg-white/5 border border-white/10 rounded-xl p-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white/10 overflow-hidden flex items-center justify-center shrink-0">
              {token.SvgIcon ? (
                <token.SvgIcon className="w-8 h-8" />
              ) : token.image ? (
                <Image
                  src={token.image}
                  alt={token.symbol}
                  width={32}
                  height={32}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-white uppercase">
                  {token.symbol.slice(0, 2)}
                </span>
              )}
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-white leading-tight">
                {token.name}
              </span>
              <span className="text-xs text-gray-400 leading-tight">
                {token.symbol}
              </span>
            </div>
          </div>

          <a
            href={`https://bscscan.com/token/${token.address}`}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-[#00C3FE] hover:underline bg-white/5 px-2 py-1 rounded-md border border-white/10"
          >
            {formatWalletAddress(token.address)} ↗
          </a>
        </div>

        {/* Security Audit Risks / Warning Explanations */}
        <div className="flex flex-col gap-2 text-xs text-gray-300 max-h-48 overflow-y-auto">
          {risks.length > 0 && (
            <div className="bg-red-500/15 border border-red-500/30 p-3 rounded-xl flex flex-col gap-1.5">
              <span className="font-bold text-red-300">
                GoPlus Security Findings:
              </span>
              <ul className="list-disc list-inside space-y-1 text-red-200">
                {risks.map((risk, idx) => (
                  <li key={idx}>{risk}</li>
                ))}
              </ul>
            </div>
          )}

          {isUnverified && risks.length === 0 && (
            <p className="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl text-amber-200 leading-relaxed">
              <strong>Unverified Token:</strong> Anyone can create a BEP-20
              token on BNB Smart Chain with any name or symbol, including fake
              versions of existing tokens.
            </p>
          )}

          {isLowLiquidity && (
            <p className="bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl text-red-200 leading-relaxed">
              <strong>Low Liquidity:</strong> This token has very shallow
              liquidity on-chain. Swapping may result in high slippage or total
              loss of funds.
            </p>
          )}
        </div>

        {/* Acknowledgment Checkbox */}
        <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={hasAcknowledged}
            onChange={(e) => setHasAcknowledged(e.target.checked)}
            className="mt-0.5 rounded border-amber-500/40 text-amber-400 focus:ring-0"
          />
          <span className="text-xs text-gray-300 font-medium">
            I understand that trading unverified or high-risk tokens carries
            significant risk and I wish to proceed.
          </span>
        </label>

        {/* Actions */}
        <div className="w-full flex items-center gap-2 pt-2">
          <button
            onClick={onClose}
            className="flex-1 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors border border-white/10"
          >
            Cancel
          </button>
          <button
            onClick={handleProceed}
            disabled={!hasAcknowledged}
            className="flex-1 h-11 rounded-xl bg-gradient-to-r from-amber-500 to-red-500 text-black font-bold text-xs hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg"
          >
            I Understand & Continue
          </button>
        </div>
      </div>
    </div>
  );
}
