/* eslint-disable */
// @ts-nocheck
import type { KyResponse } from "ky";

// --- Generated Types from OpenAPI Spec ---

export type GenerateChallengeDto = {
  address: string;
  chainId: number;
  domain: string;
  uri: string;
};

export type VerifySignatureDto = {
  message: string;
  signature: string;
};

export type ValidateChainDto = {
  chainId: number;
};

export type PrepareLimitOrderDto = {
  makerAsset: string;
  takerAsset: string;
  makerAmount: string;
  takerAmount: string;
  makerDecimals: number;
  takerDecimals: number;
  expireTime: string;
};

export type LimitOrderDto = {
  makerAsset: string;
  takerAsset: string;
  makerAmount: string;
  takerAmount: string;
  expireTime: string;
  signature: string;
  referrer?: string;
  referrerFee?: number;
  enabledDexIds?: string;
  disabledDexIds?: string;
};

export type CancelLimitOrderDto = {
  orderHash: string;
  signature: string;
};

export type Object = {};

export type Paths =
  | "/"
  | "/auth/challenge"
  | "/auth/verify"
  | "/auth/session"
  | "/auth/signout"
  | "/networks/supported"
  | "/networks/validate"
  | "/openocean/balance"
  | "/openocean/allowance"
  | "/openocean/gas-price"
  | "/openocean/quote"
  | "/openocean/swap"
  | "/goplus/token-security"
  | "/limit-orders/prepare"
  | "/limit-orders"
  | "/limit-orders/cancel"
  | "/market-data/ohlcv";

export interface KyggerTree {
  get: {
    "/": {
      pathname: "/";
    };
    "/auth/session": {
      pathname: "/auth/session";
    };
    "/networks/supported": {
      pathname: "/networks/supported";
    };
    "/openocean/balance": {
      pathname: "/openocean/balance";
      query: {
        tokens: string;
      };
    };
    "/openocean/allowance": {
      pathname: "/openocean/allowance";
      query: {
        token: string;
      };
    };
    "/openocean/gas-price": {
      pathname: "/openocean/gas-price";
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
      };
    };
    "/openocean/swap": {
      pathname: "/openocean/swap";
      query: {
        inToken: string;
        outToken: string;
        amount: string;
        inTokenDecimals: number;
        slippage?: string;
        referrer?: string;
        minOutput?: string;
      };
    };
    "/goplus/token-security": {
      pathname: "/goplus/token-security";
      query: {
        tokens: string;
      };
    };
    "/limit-orders": {
      pathname: "/limit-orders";
      query: {
        statuses?: string;
        limit?: number;
        refresh?: string;
      };
    };
    "/market-data/ohlcv": {
      pathname: "/market-data/ohlcv";
      query: {
        token: string;
        pool?: string;
        timeframe?: "minute" | "hour" | "day";
        aggregate?: number;
        limit?: number;
      };
    };
  };
  post: {
    "/auth/challenge": {
      pathname: "/auth/challenge";
      request: { json: GenerateChallengeDto };
    };
    "/auth/verify": {
      pathname: "/auth/verify";
      request: { json: VerifySignatureDto };
    };
    "/networks/validate": {
      pathname: "/networks/validate";
      request: { json: ValidateChainDto };
    };
    "/limit-orders/prepare": {
      pathname: "/limit-orders/prepare";
      request: { json: PrepareLimitOrderDto };
    };
    "/limit-orders": {
      pathname: "/limit-orders";
      request: { json: LimitOrderDto };
    };
    "/limit-orders/cancel": {
      pathname: "/limit-orders/cancel";
      request: { json: CancelLimitOrderDto };
    };
  };
  delete: {
    "/auth/signout": {
      pathname: "/auth/signout";
    };
  };
}
