"use client";

import { useMemo, useCallback, useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { TokenItem, TOKEN_LIST } from "@/app/swap/TokenSelectorModal";
import { useLiveTokenPrices } from "./useLiveTokenPrices";

export interface RouteTokenSelectorResult {
  sellToken: TokenItem;
  buyToken: TokenItem;
  isCustomToken: boolean;
  isBondingCurveRoute: boolean;
  setSellToken: (token: TokenItem) => void;
  setBuyToken: (token: TokenItem) => void;
  reverseTokens: () => void;
}

/**
 * useRouteTokenSelector:
 * - Synchronizes sellToken & buyToken with URL search params (?inputCurrency=...&outputCurrency=...)
 * - Preserves shareable swap links without triggering Next.js SSR Suspense bailouts
 * - Detects if either token routes through Mr. FUD Bonding Curve vs PancakeSwap V2 Router
 * - Incorporates real-time market prices for sellToken and buyToken
 */
export function useRouteTokenSelector(
  defaultSell: TokenItem = TOKEN_LIST[0], // BNB
  defaultBuy: TokenItem = TOKEN_LIST[1], // USDT
  extraAddresses: string[] = [],
) {
  const router = useRouter();
  const pathname = usePathname();

  const { prices: livePrices } = useLiveTokenPrices(extraAddresses);

  const [sellToken, setSellTokenState] = useState<TokenItem>(defaultSell);
  const [buyToken, setBuyTokenState] = useState<TokenItem>(defaultBuy);

  const findTokenByParam = useCallback(
    (param: string | null, fallback: TokenItem) => {
      let token: TokenItem = fallback;
      if (param) {
        const lower = param.toLowerCase();

        // Check by symbol first
        if (lower === "bnb") {
          token = TOKEN_LIST.find((t) => t.symbol === "BNB") || fallback;
        } else if (lower === "wbnb") {
          token = TOKEN_LIST.find((t) => t.symbol === "WBNB") || fallback;
        } else {
          const bySymbol = TOKEN_LIST.find(
            (t) => t.symbol.toLowerCase() === lower,
          );
          if (bySymbol) {
            token = bySymbol;
          } else {
            // Check by contract address
            const byAddress = TOKEN_LIST.find(
              (t) => t.address.toLowerCase() === lower,
            );
            if (byAddress) token = byAddress;
          }
        }
      }

      return token;
    },
    [],
  );

  // Sync from URL search params on mount and on popstate
  useEffect(() => {
    if (typeof window === "undefined") return;

    const parseParams = () => {
      const params = new URLSearchParams(window.location.search);
      const inputParam = params.get("inputCurrency");
      const outputParam = params.get("outputCurrency");

      let resolvedSell = defaultSell;
      if (inputParam) {
        resolvedSell = findTokenByParam(inputParam, defaultSell);
        setSellTokenState(resolvedSell);
      }

      if (outputParam) {
        const candidateBuy = findTokenByParam(outputParam, defaultBuy);
        const isSame =
          candidateBuy.symbol === resolvedSell.symbol &&
          candidateBuy.address.toLowerCase() ===
            resolvedSell.address.toLowerCase();

        const resolvedBuy = isSame
          ? resolvedSell.symbol === defaultBuy.symbol
            ? defaultSell
            : defaultBuy
          : candidateBuy;

        setBuyTokenState(resolvedBuy);
      }
    };

    parseParams();
    window.addEventListener("popstate", parseParams);
    return () => window.removeEventListener("popstate", parseParams);
  }, [defaultSell, defaultBuy, findTokenByParam]);

  // Merge live prices & market caps
  const effectiveSellToken = useMemo(() => {
    const live = livePrices[sellToken.address.toLowerCase()];
    if (live && live.priceUSD > 0) {
      return {
        ...sellToken,
        priceUSD: live.priceUSD,
        change24h: live.change24h ?? sellToken.change24h,
        marketCap: live.marketCap ?? sellToken.marketCap,
      };
    }
    return sellToken;
  }, [sellToken, livePrices]);

  const effectiveBuyToken = useMemo(() => {
    const live = livePrices[buyToken.address.toLowerCase()];
    if (live && live.priceUSD > 0) {
      return {
        ...buyToken,
        priceUSD: live.priceUSD,
        change24h: live.change24h ?? buyToken.change24h,
        marketCap: live.marketCap ?? buyToken.marketCap,
      };
    }
    return buyToken;
  }, [buyToken, livePrices]);

  // Update query params and state when tokens change
  const updateUrlParams = useCallback(
    (newSell: TokenItem, newBuy: TokenItem) => {
      setSellTokenState(newSell);
      setBuyTokenState(newBuy);

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        params.set(
          "inputCurrency",
          newSell.symbol === "BNB"
            ? "BNB"
            : newSell.symbol === "WBNB"
              ? "WBNB"
              : newSell.address,
        );
        params.set(
          "outputCurrency",
          newBuy.symbol === "BNB"
            ? "BNB"
            : newBuy.symbol === "WBNB"
              ? "WBNB"
              : newBuy.address,
        );
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      }
    },
    [router, pathname],
  );

  const setSellToken = useCallback(
    (token: TokenItem) => {
      const isSameAsBuy =
        token.symbol === effectiveBuyToken.symbol &&
        token.address.toLowerCase() === effectiveBuyToken.address.toLowerCase();

      if (isSameAsBuy) {
        updateUrlParams(token, effectiveSellToken);
      } else {
        updateUrlParams(token, effectiveBuyToken);
      }
    },
    [effectiveBuyToken, effectiveSellToken, updateUrlParams],
  );

  const setBuyToken = useCallback(
    (token: TokenItem) => {
      const isSameAsSell =
        token.symbol === effectiveSellToken.symbol &&
        token.address.toLowerCase() ===
          effectiveSellToken.address.toLowerCase();

      if (isSameAsSell) {
        updateUrlParams(effectiveBuyToken, token);
      } else {
        updateUrlParams(effectiveSellToken, token);
      }
    },
    [effectiveBuyToken, effectiveSellToken, updateUrlParams],
  );

  const reverseTokens = useCallback(() => {
    updateUrlParams(effectiveBuyToken, effectiveSellToken);
  }, [effectiveBuyToken, effectiveSellToken, updateUrlParams]);

  // Determine routing category
  const isBondingCurveRoute = useMemo(() => {
    return Boolean(
      effectiveSellToken.curveAddress || effectiveBuyToken.curveAddress,
    );
  }, [effectiveSellToken, effectiveBuyToken]);

  const isCustomToken = useMemo(() => {
    return Boolean(effectiveSellToken.isCustom || effectiveBuyToken.isCustom);
  }, [effectiveSellToken, effectiveBuyToken]);

  return {
    sellToken: effectiveSellToken,
    buyToken: effectiveBuyToken,
    isCustomToken,
    isBondingCurveRoute,
    setSellToken,
    setBuyToken,
    reverseTokens,
  };
}
