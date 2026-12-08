 
// @ts-nocheck
import type { KyResponse } from "ky";

// --- Generated Types from OpenAPI Spec ---

export type ChainConfigResponseDto = {
  chainId: number;
  name: string;
  openOceanSlug: string;
  nativeCurrency: Record<string, unknown>;
  rpcUrls: string[];
  blockExplorerUrls: string[];
};

export type SupportedChainsResponseDto = {
  chains: ChainConfigResponseDto[];
};

export type ValidateChainDto = {
  chainId: number;
};

export type ValidateChainResponseDto = {
  supported: boolean;
  chain?: ChainConfigResponseDto | null;
  message?: string;
};

export type GenerateChallengeDto = {
  address: string;
  chainId: number;
  domain: string;
  uri: string;
};

export type AuthChallengeResponseDto = {
  message: string;
};

export type VerifySignatureDto = {
  message: string;
  signature: string;
};

export type AuthVerifyResponseDto = {
  success: boolean;
};

export type AuthSessionResponseDto = {
  address: string;
  chainId: number;
  isSupportedChain: boolean;
  domain?: string;
  uri?: string;
  version?: string;
  statement?: string;
};

export type OpenOceanBalanceResponseDto = {
  balances?: Record<string, unknown>;
};

export type OpenOceanAllowanceResponseDto = {
  allowance?: string;
  spender?: string;
};

export type OpenOceanGasPriceResponseDto = {
  standard?: string;
  fast?: string;
  slow?: string;
};

export type SwapFeeDto = {
  bps?: number;
  amount?: string;
  amountUsd?: string;
  chargedIn?: string;
  receiver?: string;
};

export type OpenOceanQuoteResponseDto = {
  inAmount?: string;
  outAmount?: string;
  price?: string;
  priceImpact?: string;
  estimatedGas?: string;
  route?: Record<string, unknown>;
  to?: string;
  routerAddress?: string;
  provider?: "kyberswap" | "openocean";
  fee?: SwapFeeDto;
};

export type OpenOceanSwapResponseDto = {
  data?: string;
  to?: string;
  value?: string;
  gasPrice?: string;
  gas?: string;
  routerAddress?: string;
  provider?: "kyberswap" | "openocean";
  fee?: SwapFeeDto;
};

export type SwapHistoryRecordDto = {
  walletAddress: string;
  txHash: string;
  chainId: number;
  inToken: string;
  outToken: string;
  amount: string;
  outAmount?: string;
  outDecimals?: number;
  inDecimals?: number;
  status: "pending" | "confirmed" | "failed" | "cancelled";
  blockNumber?: number;
};

export type TokenSecurityRiskResponseDto = {
  honeypot?: boolean | null;
  openSource?: boolean | null;
  proxy?: boolean | null;
  blacklisted?: boolean | null;
  buyTax?: Record<string, unknown> | null;
  sellTax?: Record<string, unknown> | null;
  transferTax?: Record<string, unknown> | null;
};

export type TokenSecuritySummaryResponseDto = {
  address: string;
  symbol: string;
  name: string;
  verified: boolean;
  securityStatus: "ok" | "warning" | "flagged";
  risk: TokenSecurityRiskResponseDto;
  liquidity: Record<string, unknown>;
  warnings: string[];
  canProceed: boolean;
};

export type TokenSecurityResponseDto = {
  chainId: number;
  securityStatus: "ok" | "warning" | "flagged";
  checkedAt: string;
  tokens: TokenSecuritySummaryResponseDto[];
  warnings: string[];
};

export type PrepareLimitOrderDto = {
  makerAsset: string;
  takerAsset: string;
  makerAmount?: string;
  takerAmount?: string;
  priceType?: "exactIn" | "exactOut";
  priceAdjustmentPercent?: number;
  targetPrice?: string;
  targetPriceType?: "price" | "marketCap";
  targetTokenSymbol?: string;
  makerDecimals: number;
  takerDecimals: number;
  expireTime: string;
};

export type LimitOrderPrepareResponseDto = {
  orderId?: number;
  orderHash?: string;
  maker?: string;
  makerAsset?: string;
  takerAsset?: string;
  makerAmount?: string;
  takerAmount?: string;
  remainingMakerAmount?: string;
  expireTime?: string;
  status?: string;
  metadata?: Record<string, unknown>;
  orderMaker: string;
  message?: string;
  typedData: Record<string, unknown>;
  preparedOrder?: Record<string, unknown>;
  orderSettings?: Record<string, unknown>;
  kyberFee?: Record<string, unknown>;
};

export type LimitOrderDto = {
  orderHash: string;
  signature: string;
  makerDecimals?: number;
  takerDecimals?: number;
  referrer?: string;
  referrerFee?: number;
  enabledDexIds?: string;
  disabledDexIds?: string;
  makerAsset?: string;
  takerAsset?: string;
  makerAmount?: string;
  takerAmount?: string;
  expireTime?: string;
};

export type LimitOrderResponseDto = {
  orderId?: number;
  orderHash?: string;
  maker?: string;
  makerAsset?: string;
  takerAsset?: string;
  makerAmount?: string;
  takerAmount?: string;
  remainingMakerAmount?: string;
  expireTime?: string;
  status?: string;
  metadata?: Record<string, unknown>;
};

export type LimitOrderListResponseDto = {
  data: LimitOrderResponseDto[];
};

export type PrepareCancelLimitOrderDto = {
  orderHash: string;
  orderId?: number;
};

export type LimitOrderCancelPrepareResponseDto = {
  orderId: number;
  orderHash: string;
  chainId: number;
  maker: string;
  typedData: Record<string, unknown>;
};

export type CancelLimitOrderDto = {
  orderHash: string;
  signature: string;
  orderId?: number;
  makerAsset?: string;
  takerAsset?: string;
  makerAmount?: string;
  takerAmount?: string;
  expireTime?: string;
};

export type OhlcvCandleResponseDto = {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type OhlcvResponseDto = {
  chainId: number;
  network: string;
  pool: Record<string, unknown>;
  timeframe: string;
  marketDataStatus: "ok" | "unavailable";
  candles: OhlcvCandleResponseDto[];
};

export type Paths =
  | "/"
  | "/networks/supported"
  | "/networks/validate"
  | "/auth/challenge"
  | "/auth/verify"
  | "/auth/session"
  | "/auth/signout"
  | "/openocean/balance"
  | "/openocean/allowance"
  | "/openocean/gas-price"
  | "/openocean/quote"
  | "/openocean/swap"
  | "/openocean/swap-history"
  | "/goplus/token-security"
  | "/limit-orders/prepare"
  | "/limit-orders"
  | "/limit-orders/{orderHash}"
  | "/limit-orders/cancel/prepare"
  | "/limit-orders/cancel"
  | "/market-data/ohlcv";

export interface KyggerTree {
  get: {
    "/": {
      pathname: "/";
    };
    "/networks/supported": {
      pathname: "/networks/supported";
      response: KyResponse<SupportedChainsResponseDto>;
    };
    "/auth/session": {
      pathname: "/auth/session";
      response: KyResponse<AuthSessionResponseDto>;
    };
    "/openocean/balance": {
      pathname: "/openocean/balance";
      query: {
        chainId: number;
        account: string;
        tokens: string;
      };
      response: KyResponse<OpenOceanBalanceResponseDto>;
    };
    "/openocean/allowance": {
      pathname: "/openocean/allowance";
      query: {
        chainId: number;
        account: string;
        token: string;
      };
      response: KyResponse<OpenOceanAllowanceResponseDto>;
    };
    "/openocean/gas-price": {
      pathname: "/openocean/gas-price";
      query: {
        chainId: number;
      };
      response: KyResponse<OpenOceanGasPriceResponseDto>;
    };
    "/openocean/quote": {
      pathname: "/openocean/quote";
      query: {
        chainId: number;
        inToken: string;
        outToken: string;
        amount: string;
        inTokenDecimals: number;
        slippage?: string;
        referrer?: string;
        referrerFee?: number;
        network?: "mainnet" | "testnet";
      };
      response: KyResponse<OpenOceanQuoteResponseDto>;
    };
    "/openocean/swap": {
      pathname: "/openocean/swap";
      query: {
        chainId?: number;
        account?: string;
        swapId?: string;
        inToken: string;
        outToken: string;
        amount: string;
        inTokenDecimals: number;
        slippage?: string;
        referrer?: string;
        referrerFee?: number;
        minOutput?: string;
        gasPrice?: number;
        network?: "mainnet" | "testnet";
      };
      response: KyResponse<OpenOceanSwapResponseDto>;
    };
    "/openocean/swap-history": {
      pathname: "/openocean/swap-history";
      query: {
        address: string;
        chainId?: number;
      };
    };
    "/goplus/token-security": {
      pathname: "/goplus/token-security";
      query: {
        chainId?: number;
        tokens: string;
      };
      response: KyResponse<TokenSecurityResponseDto>;
    };
    "/limit-orders": {
      pathname: "/limit-orders";
      query: {
        network?: "mainnet" | "testnet";
        statuses?: string;
        limit?: number;
        refresh?: string;
      };
      response: KyResponse<LimitOrderListResponseDto>;
    };
    "/market-data/ohlcv": {
      pathname: "/market-data/ohlcv";
      query: {
        chainId?: number;
        token: string;
        pool?: string;
        timeframe?: "minute" | "hour" | "day";
        aggregate?: number;
        limit?: number;
      };
      response: KyResponse<OhlcvResponseDto>;
    };
  };
  post: {
    "/networks/validate": {
      pathname: "/networks/validate";
      response: KyResponse<ValidateChainResponseDto>;
      request: { json: ValidateChainDto };
    };
    "/auth/challenge": {
      pathname: "/auth/challenge";
      response: KyResponse<AuthChallengeResponseDto>;
      request: { json: GenerateChallengeDto };
    };
    "/auth/verify": {
      pathname: "/auth/verify";
      response: KyResponse<AuthVerifyResponseDto>;
      request: { json: VerifySignatureDto };
    };
    "/openocean/swap-history": {
      pathname: "/openocean/swap-history";
      request: { json: SwapHistoryRecordDto };
    };
    "/limit-orders/prepare": {
      pathname: "/limit-orders/prepare";
      query: {
        network?: "mainnet" | "testnet";
      };
      response: KyResponse<LimitOrderPrepareResponseDto>;
      request: { json: PrepareLimitOrderDto };
    };
    "/limit-orders": {
      pathname: "/limit-orders";
      query: {
        network?: "mainnet" | "testnet";
      };
      response: KyResponse<LimitOrderResponseDto>;
      request: { json: LimitOrderDto };
    };
    "/limit-orders/cancel/prepare": {
      pathname: "/limit-orders/cancel/prepare";
      query: {
        network?: "mainnet" | "testnet";
      };
      response: KyResponse<LimitOrderCancelPrepareResponseDto>;
      request: { json: PrepareCancelLimitOrderDto };
    };
    "/limit-orders/cancel": {
      pathname: "/limit-orders/cancel";
      query: {
        network?: "mainnet" | "testnet";
      };
      response: KyResponse<LimitOrderResponseDto>;
      request: { json: CancelLimitOrderDto };
    };
  };
  delete: {
    "/auth/signout": {
      pathname: "/auth/signout";
    };
    "/openocean/swap-history": {
      pathname: "/openocean/swap-history";
      query: {
        address: string;
        txHash: string;
        chainId: number;
      };
    };
    "/limit-orders/{orderHash}": {
      pathname: "/limit-orders/{orderHash}";
      params: {
        orderHash: string;
      };
    };
  };
}
