import { NextRequest, NextResponse } from "next/server";
import { isAddress } from "viem";

interface CacheEntry {
  data: TokenSecurityResult;
  timestamp: number;
}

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

// In-memory cache for audited tokens (10-minute TTL)
const securityCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const address = searchParams.get("address");
  const chainId = searchParams.get("chainId") || "56";

  if (!address || !isAddress(address)) {
    return NextResponse.json(
      { ok: false, error: "Invalid or missing token contract address" },
      { status: 400 },
    );
  }

  const normalizedAddress = address.toLowerCase();
  const cacheKey = `${chainId}:${normalizedAddress}`;

  // Check in-memory cache
  const cached = securityCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({
      ok: true,
      data: cached.data,
      source: "cache",
    });
  }

  try {
    const response = await fetch(
      `https://api.gopluslabs.io/api/v1/token_security/${chainId}?contract_addresses=${normalizedAddress}`,
      {
        headers: {
          Accept: "application/json",
        },
        next: { revalidate: 600 },
      },
    );

    if (!response.ok) {
      throw new Error(`GoPlus API responded with status ${response.status}`);
    }

    const json = await response.json();
    const result = json.result?.[normalizedAddress];

    if (!result) {
      // Default safe response if GoPlus has no adverse data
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
      return NextResponse.json({ ok: true, data: defaultData, source: "live" });
    }

    const isHoneypot = result.is_honeypot === "1";
    const buyTax = parseFloat(result.buy_tax || "0") * 100;
    const sellTax = parseFloat(result.sell_tax || "0") * 100;
    const isBlacklisted = result.is_blacklisted === "1";
    const isMintable = result.is_mintable === "1";
    const isProxy = result.is_proxy === "1";
    const cannotSellAll = result.cannot_sell_all === "1";

    const risks: string[] = [];
    if (isHoneypot) risks.push("Honeypot detected: Tokens cannot be sold.");
    if (sellTax > 10)
      risks.push(`High sell tax: ${sellTax.toFixed(1)}% fee on sales.`);
    if (buyTax > 10)
      risks.push(`High buy tax: ${buyTax.toFixed(1)}% fee on purchases.`);
    if (isBlacklisted)
      risks.push("Blacklist function: Creator can restrict specific wallets.");
    if (cannotSellAll)
      risks.push(
        "Restricted sell limits: Cannot liquidate full token balance.",
      );
    if (isProxy)
      risks.push("Upgradeable proxy: Contract code can be changed by owner.");

    const isSafe =
      !isHoneypot &&
      sellTax <= 10 &&
      buyTax <= 10 &&
      !isBlacklisted &&
      !cannotSellAll;

    const securityData: TokenSecurityResult = {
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

    securityCache.set(cacheKey, {
      data: securityData,
      timestamp: Date.now(),
    });

    return NextResponse.json({
      ok: true,
      data: securityData,
      source: "live",
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      {
        ok: false,
        error: errorMsg,
        fallbackData: {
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
        },
      },
      { status: 500 },
    );
  }
}
