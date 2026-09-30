"use client";

import { useMemo, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { TokenItem, TOKEN_LIST } from "@/app/swap/TokenSelectorModal";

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
 * - Preserves shareable swap links
 * - Detects if either token routes through Mr. FUD Bonding Curve vs PancakeSwap V2 Router
 */
export function useRouteTokenSelector(
  defaultSell: TokenItem = TOKEN_LIST[0], // BNB
  defaultBuy: TokenItem = TOKEN_LIST[1], // USDT
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Read tokens from URL query params if present, otherwise fallback to defaults
  const inputParam = searchParams.get("inputCurrency");
  const outputParam = searchParams.get("outputCurrency");

  const findTokenByParam = useCallback(
    (param: string | null, fallback: TokenItem) => {
      if (!param) return fallback;
      const lower = param.toLowerCase();

      // Check by symbol first
      if (lower === "bnb") {
        return TOKEN_LIST.find((t) => t.symbol === "BNB") || fallback;
      }
      if (lower === "wbnb") {
        return TOKEN_LIST.find((t) => t.symbol === "WBNB") || fallback;
      }

      const bySymbol = TOKEN_LIST.find((t) => t.symbol.toLowerCase() === lower);
      if (bySymbol) return bySymbol;

      // Check by contract address
      const byAddress = TOKEN_LIST.find(
        (t) => t.address.toLowerCase() === lower,
      );
      if (byAddress) return byAddress;

      return fallback;
    },
    [],
  );

  const sellToken = useMemo(() => {
    return findTokenByParam(inputParam, defaultSell);
  }, [inputParam, findTokenByParam, defaultSell]);

  const buyToken = useMemo(() => {
    const candidate = findTokenByParam(outputParam, defaultBuy);
    // Ensure buyToken is not identical to sellToken (BNB vs WBNB are valid different tokens)
    const isSame =
      candidate.symbol === sellToken.symbol &&
      candidate.address.toLowerCase() === sellToken.address.toLowerCase();

    if (isSame) {
      return sellToken.symbol === defaultBuy.symbol ? defaultSell : defaultBuy;
    }
    return candidate;
  }, [outputParam, findTokenByParam, defaultBuy, defaultSell, sellToken]);

  // Update query params when tokens change
  const updateUrlParams = useCallback(
    (newSell: TokenItem, newBuy: TokenItem) => {
      const params = new URLSearchParams(searchParams.toString());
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
    },
    [router, pathname, searchParams],
  );

  const setSellToken = useCallback(
    (token: TokenItem) => {
      const isSameAsBuy =
        token.symbol === buyToken.symbol &&
        token.address.toLowerCase() === buyToken.address.toLowerCase();

      if (isSameAsBuy) {
        updateUrlParams(token, sellToken);
      } else {
        updateUrlParams(token, buyToken);
      }
    },
    [buyToken, sellToken, updateUrlParams],
  );

  const setBuyToken = useCallback(
    (token: TokenItem) => {
      const isSameAsSell =
        token.symbol === sellToken.symbol &&
        token.address.toLowerCase() === sellToken.address.toLowerCase();

      if (isSameAsSell) {
        updateUrlParams(buyToken, token);
      } else {
        updateUrlParams(sellToken, token);
      }
    },
    [buyToken, sellToken, updateUrlParams],
  );

  const reverseTokens = useCallback(() => {
    updateUrlParams(buyToken, sellToken);
  }, [buyToken, sellToken, updateUrlParams]);

  // Determine routing category
  const isBondingCurveRoute = useMemo(() => {
    return Boolean(sellToken.curveAddress || buyToken.curveAddress);
  }, [sellToken, buyToken]);

  const isCustomToken = useMemo(() => {
    return Boolean(sellToken.isCustom || buyToken.isCustom);
  }, [sellToken, buyToken]);

  return {
    sellToken,
    buyToken,
    isCustomToken,
    isBondingCurveRoute,
    setSellToken,
    setBuyToken,
    reverseTokens,
  };
}
