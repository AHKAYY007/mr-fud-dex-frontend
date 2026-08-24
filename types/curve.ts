export interface BuyParams {
  bnbAmount: number;
  minTokensOut: number;
  referrer: `0x${string}`;
}

export interface SellParams {
  tokenAmountIn: bigint;
  minEthOut: bigint;
}
