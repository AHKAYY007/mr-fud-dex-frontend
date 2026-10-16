"use client";

import React, { useState, useEffect } from "react";

interface SlippageSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  slippage: number;
  onSlippageChange: (val: number) => void;
  isAuto?: boolean;
  onIsAutoChange?: (val: boolean) => void;
  deadlineMinutes: number;
  onDeadlineChange: (val: number) => void;
}

const PRESET_SLIPPAGES = [0.5, 1.0];

export default function SlippageSettingsModal({
  isOpen,
  onClose,
  slippage,
  onSlippageChange,
  isAuto = false,
  onIsAutoChange,
  deadlineMinutes,
  onDeadlineChange,
}: SlippageSettingsModalProps) {
  const [customSlippage, setCustomSlippage] = useState<string>(
    isAuto || PRESET_SLIPPAGES.includes(slippage) ? "" : slippage.toString(),
  );
  const [customDeadline, setCustomDeadline] = useState<string>(
    deadlineMinutes.toString(),
  );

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

  if (!isOpen) return null;

  const handleSelectPreset = (val: number) => {
    onIsAutoChange?.(false);
    onSlippageChange(val);
    setCustomSlippage("");
  };

  const handleSelectAuto = () => {
    onIsAutoChange?.(true);
    setCustomSlippage("");
  };

  const handleCustomSlippageInput = (valStr: string) => {
    onIsAutoChange?.(false);
    setCustomSlippage(valStr);
    const parsed = parseFloat(valStr);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 50) {
      onSlippageChange(parsed);
    }
  };

  const handleDeadlineInput = (valStr: string) => {
    setCustomDeadline(valStr);
    const parsed = parseInt(valStr, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 4320) {
      onDeadlineChange(parsed);
    }
  };

  const isHighSlippage = !isAuto && slippage > 5;
  const isVeryLowSlippage = !isAuto && slippage < 0.05 && slippage > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200 cursor-pointer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[360px] bg-[#02183C] border border-white/10 rounded-[20px] p-5 shadow-2xl flex flex-col gap-5 relative cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#00C3FE"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <h3 className="text-base font-semibold text-white">
              Transaction Settings
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-gray-300 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Slippage Tolerance Section */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-300">
              Slippage Tolerance
            </span>
            <span className="text-xs font-semibold text-[#00C3FE]">
              {isAuto ? "Auto" : `${slippage}%`}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {/* 0.5% Option */}
            <button
              type="button"
              onClick={() => handleSelectPreset(0.5)}
              className={`h-9 rounded-xl text-xs font-semibold transition-all border ${
                !isAuto && !customSlippage && slippage === 0.5
                  ? "bg-[#00C3FE] text-black border-[#00C3FE] shadow-md shadow-[#00C3FE]/20"
                  : "bg-white/5 hover:bg-white/10 text-white border-white/10"
              }`}
            >
              0.5%
            </button>

            {/* 1% Option */}
            <button
              type="button"
              onClick={() => handleSelectPreset(1.0)}
              className={`h-9 rounded-xl text-xs font-semibold transition-all border ${
                !isAuto && !customSlippage && slippage === 1.0
                  ? "bg-[#00C3FE] text-black border-[#00C3FE] shadow-md shadow-[#00C3FE]/20"
                  : "bg-white/5 hover:bg-white/10 text-white border-white/10"
              }`}
            >
              1%
            </button>

            {/* Auto Option */}
            <button
              type="button"
              onClick={handleSelectAuto}
              className={`h-9 rounded-xl text-xs font-semibold transition-all border ${
                isAuto && !customSlippage
                  ? "bg-[#00C3FE] text-black border-[#00C3FE] shadow-md shadow-[#00C3FE]/20"
                  : "bg-white/5 hover:bg-white/10 text-white border-white/10"
              }`}
            >
              Auto
            </button>

            {/* Others / Custom Input */}
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                placeholder="Others"
                value={customSlippage}
                onChange={(e) => handleCustomSlippageInput(e.target.value)}
                className={`w-full h-9 rounded-xl bg-white/5 border px-2 text-xs font-semibold text-white placeholder-gray-500 outline-none pr-5 text-center transition-all ${
                  !isAuto && customSlippage
                    ? "border-[#00C3FE] bg-white/10"
                    : "border-white/10"
                }`}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 pointer-events-none">
                %
              </span>
            </div>
          </div>

          {/* Slippage Risk Alerts */}
          {isHighSlippage && (
            <div className="text-[11px] text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-lg p-2 leading-tight">
              ⚠️ High slippage tolerance. Your transaction may be frontrun.
            </div>
          )}
          {isVeryLowSlippage && (
            <div className="text-[11px] text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-lg p-2 leading-tight">
              ⚠️ Slippage below 0.05% may cause the transaction to revert.
            </div>
          )}
        </div>

        {/* Transaction Deadline Section */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-300">
              Transaction Deadline
            </span>
            <span className="text-xs font-semibold text-gray-400">
              {deadlineMinutes} mins
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              placeholder="20"
              value={customDeadline}
              onChange={(e) => handleDeadlineInput(e.target.value)}
              className="w-24 h-9 rounded-xl bg-white/5 border border-white/10 px-3 text-xs font-semibold text-white placeholder-gray-500 outline-none focus:border-[#00C3FE] text-center"
            />
            <span className="text-xs text-gray-400">minutes</span>
          </div>
        </div>

        {/* Save / Close Button */}
        <button
          onClick={onClose}
          className="w-full h-10 rounded-xl bg-gradient-to-r from-[#AD46FF] to-[#00B8DB] text-white text-xs font-bold hover:opacity-90 active:scale-[0.98] transition-all shadow-lg"
        >
          Done
        </button>
      </div>
    </div>
  );
}
