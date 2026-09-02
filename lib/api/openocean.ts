export interface OpenOceanQuoteParams {
  inTokenAddress: string;
  outTokenAddress: string;
  amount: string; // formatted decimal string
  slippage: number; // e.g. 0.5 for 0.5%
  account?: string;
  gasPrice?: number;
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

export async function fetchOpenOceanQuote(params: OpenOceanQuoteParams) {
  const {
    inTokenAddress,
    outTokenAddress,
    amount,
    slippage,
    account,
    gasPrice = 3,
  } = params;

  const endpoint = account
    ? `https://open-api.openocean.finance/v3/bsc/swap_quote`
    : `https://open-api.openocean.finance/v3/bsc/quote`;

  const url = new URL(endpoint);
  url.searchParams.set("inTokenAddress", inTokenAddress);
  url.searchParams.set("outTokenAddress", outTokenAddress);
  url.searchParams.set("amount", amount);
  url.searchParams.set("gasPrice", gasPrice.toString());
  url.searchParams.set("slippage", slippage.toString());
  if (account) {
    url.searchParams.set("account", account);
  }

  try {
    const res = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
      },
      next: { revalidate: 10 },
    });

    if (!res.ok) {
      return {
        code: res.status,
        error: `OpenOcean API returned status ${res.status}`,
      };
    }

    const data = await res.json();
    return data;
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return { code: 500, error: errorMsg };
  }
}
