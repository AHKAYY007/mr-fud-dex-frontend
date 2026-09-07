import { limitSwapClient } from "@/lib/api/mrfud/client";

export interface OpenOceanQuoteParams {
  inTokenAddress: string;
  outTokenAddress: string;
  amount: string; // formatted decimal string
  slippage: number; // e.g. 0.5 for 0.5%
  account?: string;
  gasPrice?: number;
  inTokenDecimals?: number;
}

export interface OpenOceanQuoteResponse {
  code: number;
  data?: {
    inAmount: string;
    outAmount: string;
    estimatedGas: number;
    minOutAmount: string;
    price_impact: string;
    routes?: Array<{
      percentage: number;
      subRoutes?: Array<unknown>;
    }>;
    to?: string;
    data?: string;
    value?: string;
  };
  error?: string;
}

interface QuoteApiResponse {
  inAmount: string;
  outAmount: string;
  estimatedGas?: string | number;
  price_impact?: string;
  exchange?: string;
  path?: {
    routes?: Array<{
      percentage: number;
      subRoutes?: Array<unknown>;
    }>;
  };
  data?: string;
  value?: string;
}

export async function fetchOpenOceanQuote(params: OpenOceanQuoteParams) {
  const {
    inTokenAddress,
    outTokenAddress,
    amount,
    slippage,
    inTokenDecimals = 18,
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
      },
    });

    const data: QuoteApiResponse = await res.json();

    const response: OpenOceanQuoteResponse = {
      code: 200,
      data: {
        inAmount: data.inAmount,
        outAmount: data.outAmount,
        estimatedGas: Number(data.estimatedGas || 500000),
        minOutAmount: data.outAmount,
        price_impact: data.price_impact || "0%",
        routes: data.path?.routes || [],
        to: data.exchange,
        data: data.data,
        value: data.value,
      },
    };
    return response;
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    const response: OpenOceanQuoteResponse = { code: 500, error: errorMsg };
    return response;
  }
}
