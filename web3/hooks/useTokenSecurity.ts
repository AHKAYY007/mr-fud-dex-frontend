"use client";

import { useQuery } from "@tanstack/react-query";
import { limitSwapClient } from "@/lib/api/mrfud/client";
import { isAddress } from "viem";

export interface TokenSecurityResult {
  address: string;
  isSafe: boolean;
  isHoneypot: boolean;
  buyTax: number;
  sellTax: number;
  isBlacklisted: boolean;
  isMintable: boolean;
  isProxy: boolean;
  cannotSellAll: boolean;
  risks: string[];
}

interface GoPlusRawTokenData {
  is_honeypot?: string;
  buy_tax?: string;
  sell_tax?: string;
  is_blacklisted?: string;
  is_mintable?: string;
  is_proxy?: string;
  cannot_sell_all?: string;
}

export function parseTokenSecurity(
  address: string,
  raw: GoPlusRawTokenData | undefined,
) {
  const normalizedAddress = address.toLowerCase();
  if (!raw) {
    const defaultData: TokenSecurityResult = {
      address: normalizedAddress,
      isSafe: true,
      isHoneypot: false,
      buyTax: 0,
      sellTax: 0,
      isBlacklisted: false,
      isMintable: false,
      isProxy: false,
      cannotSellAll: false,
      risks: [],
    };
    return defaultData;
  }

  const isHoneypot = raw.is_honeypot === "1";
  const buyTax = parseFloat(raw.buy_tax || "0") * 100;
  const sellTax = parseFloat(raw.sell_tax || "0") * 100;
  const isBlacklisted = raw.is_blacklisted === "1";
  const isMintable = raw.is_mintable === "1";
  const isProxy = raw.is_proxy === "1";
  const cannotSellAll = raw.cannot_sell_all === "1";

  const risks: string[] = [];
  if (isHoneypot) risks.push("Honeypot detected: Tokens cannot be sold.");
  if (sellTax > 10)
    risks.push(`High sell tax: ${sellTax.toFixed(1)}% fee on sales.`);
  if (buyTax > 10)
    risks.push(`High buy tax: ${buyTax.toFixed(1)}% fee on purchases.`);
  if (isBlacklisted)
    risks.push("Blacklist function: Creator can restrict specific wallets.");
  if (cannotSellAll)
    risks.push("Restricted sell limits: Cannot liquidate full token balance.");
  if (isProxy)
    risks.push("Upgradeable proxy: Contract code can be changed by owner.");

  const isSafe =
    !isHoneypot &&
    sellTax <= 10 &&
    buyTax <= 10 &&
    !isBlacklisted &&
    !cannotSellAll;

  const result: TokenSecurityResult = {
    address: normalizedAddress,
    isSafe,
    isHoneypot,
    buyTax,
    sellTax,
    isBlacklisted,
    isMintable,
    isProxy,
    cannotSellAll,
    risks,
  };
  return result;
}

export async function fetchTokensSecurityDirect(tokens: string[]) {
  const validTokens = tokens.filter((t) => isAddress(t));
  if (validTokens.length === 0) return {};

  const res = await limitSwapClient.get({
    path: "/goplus/token-security",
    query: {
      tokens: validTokens.join(","),
    },
  });

  const json: Record<string, GoPlusRawTokenData> = await res.json();
  const resultMap: Record<string, TokenSecurityResult> = {};

  for (const tokenAddr of validTokens) {
    const normalized = tokenAddr.toLowerCase();
    resultMap[normalized] = parseTokenSecurity(
      normalized,
      json[normalized] || json[tokenAddr],
    );
  }

  return resultMap;
}

export function useTokenSecurity(address?: string) {
  return useQuery<TokenSecurityResult | null>({
    queryKey: ["token-security", address?.toLowerCase()],
    queryFn: async () => {
      if (!address || !isAddress(address)) return null;
      const resMap = await fetchTokensSecurityDirect([address]);
      return resMap[address.toLowerCase()] ?? null;
    },
    enabled: Boolean(address && isAddress(address)),
    staleTime: 1000 * 60 * 10,
  });
}
