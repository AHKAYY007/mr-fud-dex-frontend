import { limitSwapClient } from "@/lib/api/mrfud/client";

export interface OpenOceanQuoteParams {
  inTokenAddress: string;
  outTokenAddress: string;
  amount: string; // formatted decimal string
  slippage: number; // e.g. 0.5 for 0.5%
  account?: string;
  gasPrice?: number;
  inTokenDecimals?: number;
  network?: "mainnet" | "testnet";
}

export interface OpenOceanQuoteResponse {
  code: number;
  data?: {
    inAmount: string;
    outAmount: string;
    estimatedGas: number;
    minOutAmount: string;
    price_impact: string;
    routes?: Array<Record<string, unknown>>;
    to?: string;
    data?: string;
    value?: string;
  };
  error?: string;
}

// Circuit breaker to protect from 429 rate limit storms
let openOceanCooldownUntil = 0;

export function isOpenOceanRateLimited() {
  return Date.now() < openOceanCooldownUntil;
}

export function resetOpenOceanRateLimit() {
  openOceanCooldownUntil = 0;
}

export async function fetchOpenOceanQuote(params: OpenOceanQuoteParams) {
  // If in rate limit cooldown, bypass immediately without firing network requests
  if (Date.now() < openOceanCooldownUntil) {
    const remainingSec = Math.ceil(
      (openOceanCooldownUntil - Date.now()) / 1000,
    );
    return {
      code: 429,
      error: `Aggregator rate limited (cooldown ${remainingSec}s). Routing via PancakeSwap V2.`,
    };
  }

  const {
    inTokenAddress,
    outTokenAddress,
    amount,
    slippage,
    inTokenDecimals = 18,
    network,
  } = params;

  try {
    const res = await limitSwapClient.get({
      path: "/openocean/quote",
      query: {
        chainId: 56,
        inToken: inTokenAddress,
        outToken: outTokenAddress,
        amount,
        inTokenDecimals,
        slippage: slippage.toString(),
        network,
      },
    });

    const data: Record<string, unknown> = await res.json();

    const response: OpenOceanQuoteResponse = {
      code: 200,
      data: {
        inAmount: typeof data.inAmount === "string" ? data.inAmount : "",
        outAmount: typeof data.outAmount === "string" ? data.outAmount : "",
        estimatedGas: Number(data.estimatedGas || 500000),
        minOutAmount: typeof data.outAmount === "string" ? data.outAmount : "",
        price_impact:
          typeof data.priceImpact === "string" ? data.priceImpact : "0%",
        routes: Array.isArray(data.route) ? data.route : [],
        to: typeof data.to === "string" ? data.to : undefined,
        data: typeof data.data === "string" ? data.data : undefined,
        value: typeof data.value === "string" ? data.value : undefined,
      },
    };
    return response;
  } catch (err: unknown) {
    const status =
      err &&
      typeof err === "object" &&
      "response" in err &&
      err.response &&
      typeof err.response === "object" &&
      "status" in err.response
        ? err.response.status
        : undefined;

    const isRateLimit =
      status === 429 ||
      String(err).includes("429") ||
      String(err).includes("Too Many Requests");

    if (isRateLimit) {
      openOceanCooldownUntil = Date.now() + 45_000;
      return {
        code: 429,
        error: "DEX Aggregator rate limited (429). Routing via PancakeSwap V2.",
      };
    }

    const errorMsg = err instanceof Error ? err.message : String(err);
    const response: OpenOceanQuoteResponse = { code: 500, error: errorMsg };
    return response;
  }
}

export async function fetchOpenOceanSwap(params: {
  inTokenAddress: string;
  outTokenAddress: string;
  amount: string;
  inTokenDecimals?: number;
  slippage?: string;
  account?: string;
  chainId?: number;
  referrer?: string;
  minOutput?: string;
  gasPrice?: number;
  network?: "mainnet" | "testnet";
  swapId?: string;
}) {
  if (Date.now() < openOceanCooldownUntil) {
    return {
      code: 429,
      error: "DEX Aggregator rate limited (429). Routing via PancakeSwap V2.",
    };
  }

  try {
    const res = await limitSwapClient.get({
      path: "/openocean/swap",
      query: {
        chainId: params.chainId ?? 56,
        account: params.account,
        swapId: params.swapId,
        inToken: params.inTokenAddress,
        outToken: params.outTokenAddress,
        amount: params.amount,
        inTokenDecimals: params.inTokenDecimals ?? 18,
        slippage: params.slippage,
        referrer: params.referrer,
        minOutput: params.minOutput,
        gasPrice: params.gasPrice,
        network: params.network,
      },
    });

    const data = await res.json();
    return { code: 200, data };
  } catch (err: unknown) {
    const status =
      err &&
      typeof err === "object" &&
      "response" in err &&
      err.response &&
      typeof err.response === "object" &&
      "status" in err.response
        ? err.response.status
        : undefined;

    const isRateLimit =
      status === 429 ||
      String(err).includes("429") ||
      String(err).includes("Too Many Requests");

    if (isRateLimit) {
      openOceanCooldownUntil = Date.now() + 45_000;
      return {
        code: 429,
        error: "DEX Aggregator rate limited (429). Routing via PancakeSwap V2.",
      };
    }

    const errorMsg = err instanceof Error ? err.message : String(err);
    return { code: 500, error: errorMsg };
  }
}
