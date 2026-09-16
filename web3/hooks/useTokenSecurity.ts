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

export async function fetchTokensSecurityDirect(tokens: string[]) {
  const validTokens = tokens.filter((t) => isAddress(t));
  if (validTokens.length === 0) return {};

  const res = await limitSwapClient.get({
    path: "/goplus/token-security",
    query: {
      tokens: validTokens.join(","),
    },
  });

  const data = await res.json();
  const resultMap: Record<string, TokenSecurityResult> = {};

  if (Array.isArray(data.tokens)) {
    for (const t of data.tokens) {
      const normalized = t.address.toLowerCase();
      const buyTaxNum = Number(t.risk?.buyTax ?? 0);
      const sellTaxNum = Number(t.risk?.sellTax ?? 0);
      const buyTaxPct = Number.isFinite(buyTaxNum)
        ? buyTaxNum <= 1 && buyTaxNum > 0
          ? buyTaxNum * 100
          : buyTaxNum
        : 0;
      const sellTaxPct = Number.isFinite(sellTaxNum)
        ? sellTaxNum <= 1 && sellTaxNum > 0
          ? sellTaxNum * 100
          : sellTaxNum
        : 0;

      resultMap[normalized] = {
        address: normalized,
        isSafe: t.canProceed && t.securityStatus !== "flagged",
        isHoneypot: Boolean(t.risk?.honeypot),
        buyTax: buyTaxPct,
        sellTax: sellTaxPct,
        isBlacklisted: Boolean(t.risk?.blacklisted),
        isMintable: false,
        isProxy: Boolean(t.risk?.proxy),
        cannotSellAll: false,
        risks: t.warnings || [],
      };
    }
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
