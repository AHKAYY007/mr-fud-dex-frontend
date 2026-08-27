"use client";

import React, { useState, useMemo, FC, ComponentProps } from "react";
import { formatWalletAddress } from "@/lib/utils";
import {
  BNB as BNBSvg,
  USDC as USDCSvg,
  ETH as ETHSvg,
  USDT as USDTSvg,
  DAI as DAISvg,
  XVS as XVSSvg,
} from "@/components/svgs";

export interface TokenItem {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  SvgIcon: FC<ComponentProps<"svg">>;
  priceUSD: number;
  change24h: number;
}

export const TOKEN_LIST: TokenItem[] = [
  {
    symbol: "BNB",
    name: "BNB",
    address: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
    decimals: 18,
    SvgIcon: BNBSvg,
    priceUSD: 550.0,
    change24h: 0.34,
  },
  {
    symbol: "USDT",
    name: "USDT",
    address: "0x55d398326f99059fF775485246999027B3197955",
    decimals: 18,
    SvgIcon: USDTSvg,
    priceUSD: 1.0,
    change24h: 0.0,
  },
  {
    symbol: "USDC",
    name: "USDC",
    address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
    decimals: 18,
    SvgIcon: USDCSvg,
    priceUSD: 1.0,
    change24h: 0.01,
  },
  {
    symbol: "ETH",
    name: "ETH",
    address: "0x2170Ed0880ac9A755fd29B2688956BD959F933F8",
    decimals: 18,
    SvgIcon: ETHSvg,
    priceUSD: 2450.0,
    change24h: 8.9,
  },
  {
    symbol: "DAI",
    name: "DAI",
    address: "0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3",
    decimals: 18,
    SvgIcon: DAISvg,
    priceUSD: 1.0,
    change24h: 0.02,
  },
  {
    symbol: "XVS",
    name: "XVS",
    address: "0xcF6BB5389c92Bdda8a3747Ddb454cB7a64626C63",
    decimals: 18,
    SvgIcon: XVSSvg,
    priceUSD: 6.85,
    change24h: 1.15,
  },
];

interface TokenSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (token: TokenItem) => void;
  selectedToken?: TokenItem;
}

export default function TokenSelectorModal({
  isOpen,
  onClose,
  onSelect,
  selectedToken,
}: TokenSelectorModalProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredTokens = useMemo(() => {
    if (!searchQuery.trim()) return TOKEN_LIST;
    const query = searchQuery.toLowerCase().trim();
    return TOKEN_LIST.filter(
      (t) =>
        t.symbol.toLowerCase().includes(query) ||
        t.name.toLowerCase().includes(query) ||
        t.address.toLowerCase().includes(query),
    );
  }, [searchQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      {/* 345px x 685px Modal Container */}
      <div className="w-[345px] max-h-[685px] h-[685px] bg-card-blue border border-stroke-blue rounded-[15px] flex flex-col overflow-hidden shadow-2xl relative">
        {/* Header with Search Bar and ESC button */}
        <div className="w-full h-[65px] border-b border-stroke-blue bg-card-blue px-4 py-[19px] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-[6px] flex-1">
            {/* Search Icon */}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              className="text-search-blue shrink-0"
            >
              <path
                d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M21 21L16.65 16.65"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <input
              type="text"
              placeholder="Search for any token in the BNB network"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent text-[11px] text-white placeholder-search-blue outline-none w-full leading-6"
              autoFocus
            />
          </div>

          <button
            onClick={onClose}
            className="w-10 h-[27px] bg-search-blue rounded-[4px] text-[10px] font-normal text-white flex items-center justify-center hover:opacity-80 active:scale-95 transition-all shrink-0 ml-2"
          >
            ESC
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto scrollbar-none px-6 py-4 flex flex-col gap-6">
          {/* Recent Section (shown when no active search filter) */}
          {!searchQuery && (
            <div className="flex flex-col gap-3">
              <span className="text-lg font-normal text-white leading-6">
                Recent
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    onSelect(TOKEN_LIST[0]);
                    onClose();
                  }}
                  className="w-[58px] h-[58px] bg-search-blue border border-stroke-blue rounded-[12px] flex items-center justify-center hover:opacity-90 active:scale-95 transition-all shadow-sm"
                >
                  <BNBSvg className="w-8 h-8" />
                </button>
              </div>
            </div>
          )}

          {/* Tokens List Section */}
          <div className="flex flex-col gap-2">
            <span className="text-lg font-normal text-white leading-6 mb-1">
              Tokens
            </span>

            <div className="flex flex-col">
              {filteredTokens.map((token) => {
                const isSelected = selectedToken?.symbol === token.symbol;
                return (
                  <button
                    key={token.symbol}
                    onClick={() => {
                      onSelect(token);
                      onClose();
                    }}
                    className={`w-full h-[72px] flex items-center justify-between py-3 hover:bg-white/5 rounded-[12px] px-2 -mx-2 transition-colors text-left ${
                      isSelected ? "bg-white/10" : ""
                    }`}
                  >
                    <div className="flex items-center gap-[14px]">
                      {/* Token Vector Icon */}
                      <div className="w-[47px] h-[47px] flex items-center justify-center shrink-0">
                        <token.SvgIcon className="w-[47px] h-[47px]" />
                      </div>

                      {/* Token Details */}
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-[11px]">
                          <span className="text-[22px] font-semibold text-white leading-6">
                            {token.symbol}
                          </span>
                          {/* Checkbox circle indicator */}
                          <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                          >
                            <circle cx="12" cy="12" r="10" fill="#67C94D" />
                            <path
                              d="M8.5 12.5L10.5 14.5L15.5 9.5"
                              stroke="white"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>

                        <div className="flex items-center gap-2 text-sm text-sec-text">
                          <span>{token.name}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-sec-text" />
                          <span>{formatWalletAddress(token.address)}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}

              {filteredTokens.length === 0 && (
                <div className="py-8 text-center text-sm text-sec-text">
                  No tokens found matching &quot;{searchQuery}&quot;
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
