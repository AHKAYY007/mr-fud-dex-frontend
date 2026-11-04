"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { limitSwapClient, limitSwapKy } from "@/lib/api/mrfud/client";
import { CONSTANTS } from "@/web3/config/constants";
import { resolveTokenSymbol } from "@/lib/utils/tokenMeta";

export interface SwapTransaction {
  id: string;
  txHash: string;
  walletAddress: string;
  type: "Swap" | "Wrap" | "Unwrap";
  sellTokenSymbol: string;
  sellTokenAddress?: string;
  sellAmount: string;
  buyTokenSymbol: string;
  buyTokenAddress?: string;
  buyAmount: string;
  timestamp: number;
  status: "confirmed" | "failed" | "pending";
  routeType?: string;
}

const NATIVE_BNB = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
const WBNB = CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase();

function resolveSymbol(address: string | undefined) {
  if (!address) return "";
  return resolveTokenSymbol(address, address.slice(0, 6));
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

  const inLower = inToken?.toLowerCase();
  const outLower = outToken?.toLowerCase();
  let type: "Swap" | "Wrap" | "Unwrap" = "Swap";
  if (
    (inLower === NATIVE_BNB ||
      inLower === "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee") &&
    outLower === WBNB
  ) {
    type = "Wrap";
  } else if (
    inLower === WBNB &&
    (outLower === NATIVE_BNB ||
      outLower === "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee")
  ) {
    type = "Unwrap";
  }

  return {
    id: txHash,
    txHash,
    walletAddress: "all", // Backend records are session-scoped to the authenticated wallet
    type,
    sellTokenSymbol: resolveSymbol(inToken),
    sellTokenAddress: inToken,
    sellAmount: typeof rec.amount === "string" ? rec.amount : "0",
    buyTokenSymbol: resolveSymbol(outToken),
    buyTokenAddress: outToken,
    buyAmount,
    timestamp,
    status,
    routeType: type === "Swap" ? "DEX Aggregator" : "Native Wrap",
  } satisfies SwapTransaction;
}

export async function fetchBackendSwapHistory(address: string, chainId = 56) {
  const res = await limitSwapClient.get({
    path: "/openocean/swap-history",
    query: { chainId, address },
  });
  const data: unknown = await res.json();
  const records = extractRecordList(data);
  const mapped = records.map(mapBackendRecord);
  return mapped.filter((tx) => tx !== null);
}

export async function recordBackendSwap(record: {
  walletAddress: string;
  txHash: string;
  chainId: number;
  inToken: string;
  outToken: string;
  amount: string;
  outAmount?: string;
  outDecimals?: number;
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

export async function deleteBackendSwapRecord(params: {
  txHash: string;
  walletAddress: string;
  chainId?: number;
}) {
  const res = await limitSwapKy.delete("openocean/swap-history", {
    searchParams: {
      address: params.walletAddress,
      txHash: params.txHash,
      chainId: params.chainId ?? 56,
    },
  });
  if (!res.ok) {
    const error: unknown = await res.json().catch(() => ({}));
    const message =
      error &&
      typeof error === "object" &&
      "message" in error &&
      typeof error.message === "string"
        ? error.message
        : undefined;
    throw new Error(message || "Failed to delete swap history record.");
  }
  await res.json().catch(() => undefined);
}

export function useBackendSwapHistory(address?: string) {
  return useQuery({
    queryKey: ["backend-swap-history", address?.toLowerCase()],
    queryFn: () => {
      if (!address) {
        return Promise.resolve([]);
      }
      return fetchBackendSwapHistory(address, 56);
    },
    enabled: Boolean(address),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}

export function useDeleteBackendSwapRecord(address?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteBackendSwapRecord,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["backend-swap-history", address?.toLowerCase()],
      });
    },
  });
}
