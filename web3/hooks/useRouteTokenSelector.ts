"use client";

import { useMemo, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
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
 * - Preserves shareable swap links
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
  const searchParams = useSearchParams();

  const { prices: livePrices } = useLiveTokenPrices(extraAddresses);

  // Read tokens from URL query params if present, otherwise fallback to defaults
  const inputParam = searchParams.get("inputCurrency");
  const outputParam = searchParams.get("outputCurrency");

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

      // Merge real-time price if available
      const live = livePrices[token.address.toLowerCase()];
      if (live && live.priceUSD > 0) {
        return {
          ...token,
          priceUSD: live.priceUSD,
          change24h: live.change24h ?? token.change24h,
        };
      }

      return token;
    },
    [livePrices],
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
