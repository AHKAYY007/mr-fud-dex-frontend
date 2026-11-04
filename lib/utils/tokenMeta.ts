import { CONSTANTS } from "@/web3/config/constants";

export interface KnownTokenInfo {
  symbol: string;
  name: string;
  decimals: number;
  image?: string;
}

export const NATIVE_BNB_LOWER = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
export const WBNB_LOWER = CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase();
export const OCICAT_LOWER = CONSTANTS.OCICAT_TOKEN_ADDRESS.toLowerCase();

export const KNOWN_TOKENS_BY_ADDRESS: Record<string, KnownTokenInfo> = {
  [NATIVE_BNB_LOWER]: {
    symbol: "BNB",
    name: "BNB",
    decimals: 18,
  },
  [WBNB_LOWER]: {
    symbol: "WBNB",
    name: "Wrapped BNB",
    decimals: 18,
  },
  [OCICAT_LOWER]: {
    symbol: "OCICAT",
    name: "Ocicat",
    decimals: 6,
    image: "/ocicat.png",
  },
  "0x55d398326f99059ff775485246999027b3197955": {
    symbol: "USDT",
    name: "Tether USD",
    decimals: 18,
  },
  "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 18,
  },
  "0x2170ed0880ac9a755fd29b2688956bd959f933f8": {
    symbol: "ETH",
    name: "Ethereum",
    decimals: 18,
  },
  "0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3": {
    symbol: "DAI",
    name: "Dai Stablecoin",
    decimals: 18,
  },
  "0xcf6bb5389c92bdda8a3747ddb454cb7a64626c63": {
    symbol: "XVS",
    name: "Venus",
    decimals: 18,
  },
  "0xe9e7cea3dedca5984780bafc599bd69add087d56": {
    symbol: "BUSD",
    name: "Binance USD",
    decimals: 18,
  },
  "0x0e09fabb73bd3ade0a17ecc321fd13a19e81ce82": {
    symbol: "CAKE",
    name: "PancakeSwap Token",
    decimals: 18,
  },
};

export const STABLE_AND_NATIVE_SYMBOLS = new Set([
  "BNB",
  "WBNB",
  "USDT",
  "USDC",
  "DAI",
  "BUSD",
]);

export function resolveLimitOrderType(sellSymbol: string, buySymbol: string) {
  const sellsQuoteAsset = STABLE_AND_NATIVE_SYMBOLS.has(
    sellSymbol.toUpperCase(),
  );
  const buysQuoteAsset = STABLE_AND_NATIVE_SYMBOLS.has(buySymbol.toUpperCase());
  return sellsQuoteAsset && !buysQuoteAsset ? "Limit Buy" : "Limit Sell";
}

/**
 * Resolves a token symbol from an address or existing symbol string.
 * Returns the resolved uppercase symbol, short hex representation, or fallback.
 */
export function resolveTokenSymbol(
  addressOrSymbol?: string,
  fallback = "TOKEN",
) {
  if (!addressOrSymbol || typeof addressOrSymbol !== "string") {
    return fallback;
  }

  const trimmed = addressOrSymbol.trim();
  if (trimmed === "") {
    return fallback;
  }

  const lower = trimmed.toLowerCase();
  const known = KNOWN_TOKENS_BY_ADDRESS[lower];
  if (known) {
    return known.symbol;
  }

  // If this is a valid EVM address format, shorten it
  if (/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
    return `${trimmed.slice(0, 4)}...${trimmed.slice(-3)}`;
  }

  // If it's already a symbol (e.g. "BNB", "OCICAT", "USDT")
  if (trimmed.length <= 12 && !trimmed.startsWith("0x")) {
    return trimmed.toUpperCase();
  }

  return trimmed;
}

/**
 * Resolves token image URL if known.
 */
export function resolveTokenImage(addressOrSymbol?: string) {
  if (!addressOrSymbol) return undefined;
  const lower = addressOrSymbol.toLowerCase();
  if (KNOWN_TOKENS_BY_ADDRESS[lower]?.image) {
    return KNOWN_TOKENS_BY_ADDRESS[lower].image;
  }
  if (lower === "ocicat") {
    return "/ocicat.png";
  }
  return undefined;
}
