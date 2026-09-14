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

export async function fetchOpenOceanQuote(params: OpenOceanQuoteParams) {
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

    const data = await res.json();

    const response: OpenOceanQuoteResponse = {
      code: 200,
      data: {
        inAmount: data.inAmount ?? "",
        outAmount: data.outAmount ?? "",
        estimatedGas: Number(data.estimatedGas || 500000),
        minOutAmount: data.outAmount ?? "",
        price_impact: data.priceImpact || "0%",
        routes: data.route ? [data.route] : [],
        to: (data as any).to,
        data: (data as any).data,
        value: (data as any).value,
      },
    };
    return response;
  } catch (err: unknown) {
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
    const errorMsg = err instanceof Error ? err.message : String(err);
    return { code: 500, error: errorMsg };
  }
}
