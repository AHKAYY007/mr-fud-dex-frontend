"use client";
/* eslint-disable no-restricted-syntax -- Web3 dynamic contract address resolution requires type assertion */

import React, {
  useState,
  useMemo,
  useEffect,
  FC,
  ComponentProps,
  useCallback,
} from "react";
import Image from "next/image";
import { formatWalletAddress } from "@/lib/utils";
import {
  BNB as BNBSvg,
  USDC as USDCSvg,
  ETH as ETHSvg,
  USDT as USDTSvg,
  DAI as DAISvg,
  XVS as XVSSvg,
} from "@/components/svgs";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { useTokens } from "@/context/TokensContext";
import { useAccount, useReadContract, useBalance } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { isAddress, formatUnits, erc20Abi } from "viem";
import { CONSTANTS } from "@/web3/config/constants";
import { TokenSecurityResult } from "@/app/api/token-security/route";

import { useLiveTokenPrices } from "@/web3/hooks/useLiveTokenPrices";

export interface TokenItem {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  SvgIcon?: FC<ComponentProps<"svg">>;
  image?: string;
  priceUSD: number;
  marketCap?: number;
  totalSupply?: number;
  change24h?: number;
  curveAddress?: string;
  isCustom?: boolean;
  isVerified?: boolean;
  isHoneypot?: boolean;
  buyTax?: number;
  sellTax?: number;
  securityRisks?: string[];
}

export const NATIVE_BNB_ADDRESS = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";

export const TOKEN_LIST: TokenItem[] = [
  {
    symbol: "BNB",
    name: "BNB",
    address: NATIVE_BNB_ADDRESS,
    decimals: 18,
    SvgIcon: BNBSvg,
    priceUSD: 0,
    change24h: 0,
    isVerified: true,
    totalSupply: 140_000_000,
  },
  {
    symbol: "WBNB",
    name: "Wrapped BNB",
    address: CONSTANTS.WBNB_CONTRACT_ADDRESS,
    decimals: 18,
    SvgIcon: BNBSvg,
    priceUSD: 0,
    change24h: 0,
    isVerified: true,
    totalSupply: 140_000_000,
  },
  {
    symbol: "USDT",
    name: "USDT",
    address: "0x55d398326f99059fF775485246999027B3197955",
    decimals: 18,
    SvgIcon: USDTSvg,
    priceUSD: 1.0,
    change24h: 0.0,
    isVerified: true,
    totalSupply: 120_000_000_000,
  },
  {
    symbol: "USDC",
    name: "USDC",
    address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
    decimals: 18,
    SvgIcon: USDCSvg,
    priceUSD: 1.0,
    change24h: 0.0,
    isVerified: true,
    totalSupply: 35_000_000_000,
  },
  {
    symbol: "OCICAT",
    name: "Ocicat",
    address: CONSTANTS.OCICAT_TOKEN_ADDRESS,
    decimals: 6,
    image: "/ocicat.png",
    priceUSD: 0,
    change24h: 0,
    isVerified: true,
    totalSupply: 678_000_000_000_000,
  },
  {
    symbol: "ETH",
    name: "ETH",
    address: "0x2170Ed0880ac9A755fd29B2688956BD959F933F8",
    decimals: 18,
    SvgIcon: ETHSvg,
    priceUSD: 0,
    change24h: 0,
    isVerified: true,
    totalSupply: 120_000_000,
  },
  {
    symbol: "DAI",
    name: "DAI",
    address: "0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3",
    decimals: 18,
    SvgIcon: DAISvg,
    priceUSD: 1.0,
    change24h: 0.0,
    isVerified: true,
    totalSupply: 5_000_000_000,
  },
  {
    symbol: "XVS",
    name: "XVS",
    address: "0xcF6BB5389c92Bdda8a3747Ddb454cB7a64626C63",
    decimals: 18,
    SvgIcon: XVSSvg,
    priceUSD: 0,
    change24h: 0,
    isVerified: true,
    totalSupply: 30_000_000,
  },
];

interface TokenSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (token: TokenItem) => void;
  selectedToken?: TokenItem;
}

// Sub-component to fetch and display live balance & security pill for a token row
function TokenRow({
  token,
  isSelected,
  onSelect,
}: {
  token: TokenItem;
  isSelected: boolean;
  onSelect: (token: TokenItem) => void;
}) {
  const { address } = useAccount();
  const isNativeBNB =
    token.symbol === "BNB" ||
    token.address.toLowerCase() === NATIVE_BNB_ADDRESS.toLowerCase();

  // Native BNB Balance
  const { data: nativeBalanceData } = useBalance({
    address: isNativeBNB ? address : undefined,
    chainId: 56,
  });

  // ERC-20 Token Balance
  const isAddressValid = isAddress(token.address);
  const tokenContractAddress = isAddressValid
    ? (token.address as `0x${string}`)
    : undefined;

  const { data: rawErc20Balance } = useReadContract({
    address: !isNativeBNB ? tokenContractAddress : undefined,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address && !isNativeBNB ? [address] : undefined,
  });

  const formattedBalance = useMemo(() => {
    if (!address) return null;
    if (isNativeBNB) {
      if (!nativeBalanceData) return "0.00";
      const val = parseFloat(nativeBalanceData.formatted);
      return val > 0 ? val.toFixed(4) : "0.00";
    }
    if (typeof rawErc20Balance === "bigint") {
      const val = parseFloat(
        formatUnits(rawErc20Balance, token.decimals || 18),
      );
      return val > 0 ? (val < 0.0001 ? "<0.0001" : val.toFixed(4)) : "0.00";
    }
    return "0.00";
  }, [
    address,
    isNativeBNB,
    nativeBalanceData,
    rawErc20Balance,
    token.decimals,
  ]);

  return (
    <button
      onClick={() => onSelect(token)}
      className={`w-full h-[72px] flex items-center justify-between py-3 hover:bg-white/5 rounded-[12px] px-2 -mx-2 transition-colors text-left group ${
        isSelected ? "bg-white/10" : ""
      }`}
    >
      <div className="flex items-center gap-[14px]">
        {/* Token Vector / Image Icon */}
        <div className="w-[44px] h-[44px] rounded-full overflow-hidden flex items-center justify-center shrink-0 bg-white/5 border border-white/10">
          {token.SvgIcon ? (
            <token.SvgIcon className="w-[44px] h-[44px]" />
          ) : token.image ? (
            <Image
              src={token.image}
              alt={token.symbol}
              width={44}
              height={44}
              className="w-full h-full object-cover rounded-full"
            />
          ) : (
            <span className="text-sm font-bold text-white uppercase">
              {token.symbol.slice(0, 3)}
            </span>
          )}
        </div>

        {/* Token Details */}
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-[8px]">
            <span className="text-[18px] font-semibold text-white leading-6">
              {token.symbol}
            </span>
            {token.isVerified && <VerifiedBadge size="sm" />}
            {token.isHoneypot && (
              <span className="text-[10px] bg-red-500/20 text-red-300 border border-red-500/30 px-1.5 py-0.5 rounded font-bold">
                🚨 Honeypot
              </span>
            )}
            {Boolean(
              token.sellTax && token.sellTax > 0 && !token.isHoneypot,
            ) && (
              <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded font-medium">
                Tax: {token.sellTax}%
              </span>
            )}
            {token.isCustom &&
              !token.isHoneypot &&
              (!token.sellTax || token.sellTax === 0) && (
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded font-medium">
                  🛡️ Audited Safe
                </span>
              )}
            {isSelected && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" fill="#67C94D" />
                <path
                  d="M8.5 12.5L10.5 14.5L15.5 9.5"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {token.curveAddress && (
              <span className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 rounded font-medium">
                Curve
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-sec-text">
            <span className="max-w-[120px] truncate">{token.name}</span>
            <span className="w-1 h-1 rounded-full bg-sec-text shrink-0" />
            <span>{formatWalletAddress(token.address)}</span>
          </div>
        </div>
      </div>

      {/* Price & Balance */}
      <div className="flex flex-col items-end gap-0.5">
        {address ? (
          <>
            <span className="text-sm font-medium text-white group-hover:text-[#00C3FE] transition-colors">
              {formattedBalance}
            </span>
            <span className="text-[11px] text-sec-text">
              {token.priceUSD > 0
                ? `$${token.priceUSD < 0.01 ? token.priceUSD.toPrecision(3) : token.priceUSD.toFixed(2)}`
                : "Balance"}
            </span>
          </>
        ) : token.priceUSD > 0 ? (
          <span className="text-xs text-gray-300 font-medium">
            $
            {token.priceUSD < 0.01
              ? token.priceUSD.toPrecision(3)
              : token.priceUSD.toFixed(2)}
          </span>
        ) : null}
      </div>
    </button>
  );
}

export default function TokenSelectorModal({
  isOpen,
  onClose,
  onSelect,
  selectedToken,
}: TokenSelectorModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const { tokens: launchpadTokens } = useTokens();

  // Extract extra addresses to fetch live prices for
  const extraTokenAddresses = useMemo(() => {
    return launchpadTokens
      .map((lp) => lp.contractAddress)
      .filter((addr): addr is string => Boolean(addr));
  }, [launchpadTokens]);

  const { prices: livePrices } = useLiveTokenPrices(extraTokenAddresses);

  // On-chain resolution for custom token address search
  const isSearchAddress = isAddress(searchQuery.trim());
  const searchAddress = isSearchAddress
    ? (searchQuery.trim() as `0x${string}`)
    : undefined;

  const { data: customSymbol } = useReadContract({
    address: searchAddress,
    abi: erc20Abi,
    functionName: "symbol",
  });

  const { data: customName } = useReadContract({
    address: searchAddress,
    abi: erc20Abi,
    functionName: "name",
  });

  const { data: customDecimals } = useReadContract({
    address: searchAddress,
    abi: erc20Abi,
    functionName: "decimals",
  });

  // Background instant security audit scan for pasted address
  const { data: securityAuditData } = useQuery<TokenSecurityResult | null>({
    queryKey: ["tokenSecurityScan", searchAddress],
    queryFn: async () => {
      if (!searchAddress) return null;
      try {
        const res = await fetch(
          `/api/token-security?address=${searchAddress}&chainId=56`,
        );
        if (!res.ok) return null;
        const json = await res.json();
        return json.data as TokenSecurityResult;
      } catch {
        return null;
      }
    },
    enabled: Boolean(searchAddress && isSearchAddress),
    staleTime: 600_000,
  });

  // Combine default verified tokens with Mr. FUD launchpad tokens and live market prices
  const allAvailableTokens = useMemo(() => {
    const map = new Map<string, TokenItem>();

    // 1. Add verified default tokens with live prices
    TOKEN_LIST.forEach((t) => {
      const key = t.address.toLowerCase();
      const live = livePrices[key];
      map.set(key, {
        ...t,
        priceUSD: live?.priceUSD ?? t.priceUSD,
        change24h: live?.change24h ?? t.change24h,
        marketCap:
          live?.marketCap && live.marketCap > 0 ? live.marketCap : undefined,
      });
    });

    // 2. Add tokens from Mr. FUD Launchpad with live prices
    launchpadTokens.forEach((lp) => {
      if (lp.contractAddress && !map.has(lp.contractAddress.toLowerCase())) {
        const key = lp.contractAddress.toLowerCase();
        const live = livePrices[key];
        map.set(key, {
          symbol: lp.ticker || lp.name,
          name: lp.name,
          address: lp.contractAddress,
          decimals: 18,
          image: lp.image || "/ocicat.png",
          priceUSD: live?.priceUSD ?? (lp.currentPrice || lp.initialPrice || 0),
          change24h: live?.change24h,
          marketCap:
            live?.marketCap && live.marketCap > 0 ? live.marketCap : undefined,
          curveAddress: lp.curveAddress,
          isVerified: Boolean(lp.curveAddress),
        });
      }
    });

    // 3. Add custom queried token if resolved from address
    if (
      isSearchAddress &&
      searchAddress &&
      customSymbol &&
      customName &&
      !map.has(searchAddress.toLowerCase())
    ) {
      const key = searchAddress.toLowerCase();
      const live = livePrices[key];
      map.set(key, {
        symbol: customSymbol,
        name: customName,
        address: searchAddress,
        decimals: customDecimals ?? 18,
        priceUSD: live?.priceUSD ?? 0,
        change24h: live?.change24h,
        marketCap:
          live?.marketCap && live.marketCap > 0 ? live.marketCap : undefined,
        isCustom: true,
        isVerified: false,
        isHoneypot: securityAuditData?.isHoneypot,
        buyTax: securityAuditData?.buyTax,
        sellTax: securityAuditData?.sellTax,
        securityRisks: securityAuditData?.risks,
      });
    }

    return Array.from(map.values());
  }, [
    launchpadTokens,
    livePrices,
    isSearchAddress,
    searchAddress,
    customSymbol,
    customName,
    customDecimals,
    securityAuditData,
  ]);

  const filteredTokens = useMemo(() => {
    if (!searchQuery.trim()) return allAvailableTokens;
    const query = searchQuery.toLowerCase().trim();
    return allAvailableTokens.filter(
      (t) =>
        t.symbol.toLowerCase().includes(query) ||
        t.name.toLowerCase().includes(query) ||
        t.address.toLowerCase().includes(query),
    );
  }, [searchQuery, allAvailableTokens]);

  const handleSelectToken = useCallback(
    (token: TokenItem) => {
      onSelect(token);
      onClose();
      setSearchQuery("");
    },
    [onSelect, onClose],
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-in fade-in duration-200 cursor-pointer"
      onClick={onClose}
    >
      {/* 360px x 685px Modal Container */}
      <div
        className="w-full max-w-[380px] max-h-[685px] h-[685px] bg-[#02183C] border border-white/10 rounded-[20px] flex flex-col overflow-hidden shadow-2xl relative cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Search Bar and ESC button */}
        <div className="w-full h-[68px] border-b border-white/10 bg-[#02183C] px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-[8px] flex-1 bg-white/5 rounded-xl px-3 py-2 border border-white/10">
            {/* Search Icon */}
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              className="text-gray-400 shrink-0"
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
              placeholder="Search name, symbol or paste 0x address"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent text-[13px] text-white placeholder-gray-400 outline-none w-full"
              autoFocus
            />
          </div>

          <button
            onClick={onClose}
            className="w-10 h-[34px] bg-white/10 hover:bg-white/20 rounded-[8px] text-[11px] font-semibold text-white flex items-center justify-center active:scale-95 transition-all shrink-0 ml-2 border border-white/10"
          >
            ESC
          </button>
        </div>

        {/* Pinned Quick Tokens */}
        {!searchQuery && (
          <div className="px-5 pt-3 pb-2 border-b border-white/5 flex items-center gap-2 overflow-x-auto scrollbar-none">
            {TOKEN_LIST.slice(0, 4).map((t) => (
              <button
                key={t.symbol}
                onClick={() => handleSelectToken(t)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white transition-colors shrink-0"
              >
                {t.SvgIcon ? (
                  <t.SvgIcon className="w-4 h-4" />
                ) : t.image ? (
                  <Image
                    src={t.image}
                    alt={t.symbol}
                    width={16}
                    height={16}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                ) : null}
                <span>{t.symbol}</span>
                {t.isVerified && <VerifiedBadge size="sm" />}
              </button>
            ))}
          </div>
        )}

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto scrollbar-none px-5 py-3 flex flex-col gap-4">
          <div className="flex flex-col">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              All Tokens ({filteredTokens.length})
            </span>

            <div className="flex flex-col divide-y divide-white/5">
              {filteredTokens.map((token) => (
                <TokenRow
                  key={`${token.symbol}_${token.address}`}
                  token={token}
                  isSelected={
                    selectedToken?.symbol === token.symbol &&
                    selectedToken?.address.toLowerCase() ===
                      token.address.toLowerCase()
                  }
                  onSelect={handleSelectToken}
                />
              ))}

              {filteredTokens.length === 0 && (
                <div className="py-12 text-center flex flex-col items-center justify-center gap-2 text-gray-400">
                  <svg
                    className="w-8 h-8 opacity-40"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span className="text-sm">
                    No tokens found matching &quot;{searchQuery}&quot;
                  </span>
                  {isSearchAddress && !customSymbol && (
                    <span className="text-xs text-yellow-400/80">
                      Valid BEP-20 address not detected or has no symbol
                      metadata.
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
