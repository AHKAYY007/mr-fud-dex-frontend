"use client";

import { useQuery } from "@tanstack/react-query";
import { limitSwapClient } from "@/lib/api/mrfud/client";

export interface SwapTransaction {
  id: string;
  txHash: string;
  walletAddress: string;
  type: "Swap" | "Wrap" | "Unwrap";
  sellTokenSymbol: string;
  sellAmount: string;
  buyTokenSymbol: string;
  buyAmount: string;
  timestamp: number;
  status: "confirmed" | "failed" | "pending";
  routeType?: string;
}

const NATIVE_BNB = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
const WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c".toLowerCase();

// Known BSC token addresses -> symbol (frontend-resolved, backend only stores addresses)
const KNOWN_TOKEN_SYMBOLS: Record<string, string> = {
  [NATIVE_BNB]: "BNB",
  [WBNB]: "WBNB",
  "0x55d398326f99059ff775485246999027b3197955": "USDT",
  "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": "USDC",
  "0x2170ed0880ac9a755fd29b2688956bd959f933f8": "ETH",
  "0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3": "DAI",
  "0xcf6bb5389c92bdda8a3747ddb454cb7a64626c63": "XVS",
  "0xe9e7cea3dedca5984780bafc599bd69add087d56": "BUSD",
  "0x0e09fabb73bd3ade0a17ecc321fd13a19e81ce82": "CAKE",
};

function resolveSymbol(address: string | undefined) {
  if (!address) return "";
  const key = address.toLowerCase();
  if (KNOWN_TOKEN_SYMBOLS[key]) return KNOWN_TOKEN_SYMBOLS[key];
  if (/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return `${address.slice(0, 4)}...${address.slice(-3)}`;
  }
  return address.slice(0, 6);
}

function toMsTimestamp(value: unknown) {
  if (typeof value === "number" && isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Date.parse(value);
    if (!isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function extractRecordList(data: unknown) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    for (const nested of Object.values(data)) {
      if (Array.isArray(nested)) return nested;
    }
  }
  return [];
}

type RawHistoryRecord = Record<string, unknown>;

function mapBackendRecord(rec: RawHistoryRecord) {
  const txHash =
    typeof rec.txHash === "string"
      ? rec.txHash
      : typeof rec.tx_hash === "string"
        ? rec.tx_hash
        : typeof rec.hash === "string"
          ? rec.hash
          : undefined;
  if (!txHash || !txHash.startsWith("0x")) return null;

  const inToken =
    typeof rec.inToken === "string"
      ? rec.inToken
      : typeof rec.in_token === "string"
        ? rec.in_token
        : undefined;
  const outToken =
    typeof rec.outToken === "string"
      ? rec.outToken
      : typeof rec.out_token === "string"
        ? rec.out_token
        : undefined;

  const status =
    rec.status === "confirmed"
      ? "confirmed"
      : rec.status === "failed"
        ? "failed"
        : "pending";

  const timestamp =
    toMsTimestamp(rec.createdAt ?? rec.created_at ?? rec.timestamp) ||
    Date.now();

  const buyAmount =
    typeof rec.outAmount === "string"
      ? rec.outAmount
      : typeof rec.out_amount === "string"
        ? rec.out_amount
        : "";

  return {
    id: txHash,
    txHash,
    walletAddress: "all", // Backend records are session-scoped to the authenticated wallet
    type: "Swap",
    sellTokenSymbol: resolveSymbol(inToken),
    sellAmount: typeof rec.amount === "string" ? rec.amount : "0",
    buyTokenSymbol: resolveSymbol(outToken),
    buyAmount,
    timestamp,
    status,
    routeType: "DEX Aggregator",
  } satisfies SwapTransaction;
}

export async function fetchBackendSwapHistory(chainId = 56) {
  const res = await limitSwapClient.get({
    path: "/openocean/swap-history",
    query: { chainId },
  });
  const data: unknown = await res.json();
  const records = extractRecordList(data);
  const mapped = records.map(mapBackendRecord);
  return mapped.filter((tx) => tx !== null);
}

export async function recordBackendSwap(record: {
  txHash: string;
  chainId: number;
  inToken: string;
  outToken: string;
  amount: string;
  outAmount?: string;
  status: "pending" | "confirmed" | "failed";
  blockNumber?: number;
}) {
  try {
    const res = await limitSwapClient.post({
      path: "/openocean/swap-history",
      json: record,
    });
    await res.json().catch(() => undefined);
  } catch {
    // History recording is best-effort; never block the swap flow
  }
}

export function useBackendSwapHistory(enabled: boolean) {
  return useQuery({
    queryKey: ["backend-swap-history"],
    queryFn: () => fetchBackendSwapHistory(56),
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}
