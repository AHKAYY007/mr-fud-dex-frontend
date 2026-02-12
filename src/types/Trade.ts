
export interface Trade {
  txHash: string;
  price: number;
  timestamp: string;
}

export interface Candle {
  time: number; // UNIX timestamp
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface TokenTrade {
  _id?: string;
  txHash?: string;
  wallet?: string;
  tokenAddress?: string;
  type?: "buy" | "sell" | string;
  amountInChainCurrency?: number;
  amountInToken?: number;
  price?: number;
  value?: number;
  chain?: string;
  timestamp?: string;
  tokenDetails?: {
    name?: string;
    ticker?: string;
    image?: string;
  };
  source?: "external" | "ocicat" | string;
  image?: string;
  ticker?: string;
}
