"use client";
/* eslint-disable no-restricted-syntax -- Web3 and EIP-712 typing require type assertions */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { limitSwapClient } from "@/lib/api/mrfud/client";
import { useAccount, useSignMessage } from "wagmi";
import { useBackendAuth } from "./useBackendAuth";
import toast from "react-hot-toast";

export interface CreateLimitOrderParams {
  makerAsset: string;
  takerAsset: string;
  makerAmount: string;
  takerAmount: string;
  makerDecimals: number;
  takerDecimals: number;
  expireTime: string; // timestamp in ms string
  referrer?: string;
  referrerFee?: number;
  onStatusUpdate?: (
    status: "awaiting_wallet" | "submitting" | "confirmed",
    detail?: string,
  ) => void;
}

export interface BackendLimitOrder {
  id?: string;
  orderHash?: string;
  maker?: string;
  makerAsset: string;
  takerAsset: string;
  makerAmount: string;
  takerAmount: string;
  expireTime: string;
  status: "open" | "filled" | "cancelled" | "expired" | number | string;
  createdAt?: number | string;
  signature?: string;
  makerTokenSymbol?: string;
  takerTokenSymbol?: string;
}

interface PreparedLimitOrderResponse {
  makerAsset: string;
  takerAsset: string;
  makerAmount: string;
  takerAmount: string;
  expireTime: string;
  orderMaker: string;
  message: string;
}

export function useBackendLimitOrders() {
  const { address, isConnected } = useAccount();
  const { isAuthenticated } = useBackendAuth();
  const queryClient = useQueryClient();
  const { signMessageAsync } = useSignMessage();

  // Query authenticated user's limit orders
  const {
    data: orders,
    isLoading: isLoadingOrders,
    isRefetching: isRefetchingOrders,
    refetch: refetchOrders,
  } = useQuery<BackendLimitOrder[]>({
    queryKey: ["backend-limit-orders", address],
    queryFn: async () => {
      if (!isConnected || !address || !isAuthenticated) return [];
      try {
        const res = await limitSwapClient.get({
          path: "/limit-orders",
        });
        const json = await res.json();
        const orderList = (
          Array.isArray(json) ? json : (json.data ?? [])
        ) as BackendLimitOrder[];
        return orderList;
      } catch {
        return [];
      }
    },
    enabled: Boolean(isConnected && address && isAuthenticated),
    staleTime: 15000,
  });

  const refreshOrders = async () => {
    if (!isConnected || !address) return [];
    try {
      const res = await limitSwapClient.get({
        path: "/limit-orders",
        query: {
          refresh: "true",
        },
      });
      const json = await res.json();
      const orderList = (
        Array.isArray(json) ? json : (json.data ?? [])
      ) as BackendLimitOrder[];
      queryClient.setQueryData(["backend-limit-orders", address], orderList);
      toast.success("Synchronized orders with blockchain!");
      return orderList;
    } catch {
      toast.error("Failed to refresh orders from chain");
      return [];
    }
  };

  // Prepare, sign, and submit limit order
  const createOrderMutation = useMutation({
    mutationFn: async (params: CreateLimitOrderParams) => {
      params.onStatusUpdate?.("awaiting_wallet", "Preparing limit order...");

      // 1. Prepare order from backend
      const prepRes = await limitSwapClient.post({
        path: "/limit-orders/prepare",
        json: {
          makerAsset: params.makerAsset,
          takerAsset: params.takerAsset,
          makerAmount: params.makerAmount,
          takerAmount: params.takerAmount,
          makerDecimals: params.makerDecimals,
          takerDecimals: params.takerDecimals,
          expireTime: params.expireTime,
        },
      });

      if (!prepRes.ok) {
        const errorJson = (await prepRes.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(
          errorJson.message || "Failed to prepare limit order with server.",
        );
      }

      const rawPrepared = (await prepRes.json()) as
        | PreparedLimitOrderResponse
        | { data?: PreparedLimitOrderResponse; message?: string };

      const prepared = (
        rawPrepared &&
        typeof rawPrepared === "object" &&
        "data" in rawPrepared &&
        rawPrepared.data
          ? rawPrepared.data
          : rawPrepared
      ) as PreparedLimitOrderResponse;

      const messageToSign =
        typeof prepared?.message === "string"
          ? prepared.message
          : typeof rawPrepared === "object" &&
              rawPrepared &&
              "message" in rawPrepared &&
              typeof rawPrepared.message === "string"
            ? rawPrepared.message
            : undefined;

      if (!messageToSign) {
        throw new Error("Server did not return a valid message to sign.");
      }

      // 2. Sign prepared message with wallet
      params.onStatusUpdate?.(
        "awaiting_wallet",
        "Please sign the order in your wallet",
      );
      const signature = await signMessageAsync({
        message: messageToSign,
      });

      // 3. Immediately transition to submitting state once signature is obtained
      params.onStatusUpdate?.(
        "submitting",
        "Submitting limit order to OpenOcean network...",
      );
      const toastId = toast.loading(
        "Submitting limit order to OpenOcean network...",
        {
          id: "limit-order-progress",
        },
      );

      try {
        // 4. Submit signed limit order
        const createRes = await limitSwapClient.post({
          path: "/limit-orders",
          json: {
            makerAsset: prepared.makerAsset || params.makerAsset,
            takerAsset: prepared.takerAsset || params.takerAsset,
            makerAmount: prepared.makerAmount || params.makerAmount,
            takerAmount: prepared.takerAmount || params.takerAmount,
            expireTime: prepared.expireTime || params.expireTime,
            signature,
            referrer: params.referrer,
            referrerFee: params.referrerFee,
          },
        });

        if (!createRes.ok) {
          const errorJson = (await createRes.json().catch(() => ({}))) as {
            message?: string;
          };
          throw new Error(errorJson.message || "Failed to submit limit order.");
        }

        const result = await createRes.json();
        params.onStatusUpdate?.(
          "confirmed",
          "Limit order placed successfully!",
        );
        toast.success("Limit order successfully created and indexed!", {
          id: toastId,
        });
        return result;
      } catch (err) {
        toast.dismiss(toastId);
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["backend-limit-orders"] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.toLowerCase().includes("user rejected") ||
        msg.toLowerCase().includes("rejected")
      ) {
        toast.error("Signature request was rejected.", {
          id: "limit-order-progress",
        });
      } else {
        toast.error(`Failed to submit limit order: ${msg}`, {
          id: "limit-order-progress",
        });
      }
    },
  });

  // Cancel limit order
  const cancelOrderMutation = useMutation({
    mutationFn: async (orderHash: string) => {
      // Sign cancellation payload matching backend verification format
      const cancelMessage = `orderHash:\n${orderHash}`;
      const signature = await signMessageAsync({ message: cancelMessage });

      const cancelRes = await limitSwapClient.post({
        path: "/limit-orders/cancel",
        json: {
          orderHash,
          signature,
        },
      });
      const result = await cancelRes.json();
      return result;
    },
    onSuccess: () => {
      toast.success("Limit order cancelled.");
      queryClient.invalidateQueries({ queryKey: ["backend-limit-orders"] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Failed to cancel order: ${msg}`);
    },
  });

  return {
    orders: orders || [],
    isLoadingOrders,
    isRefetchingOrders,
    refetchOrders,
    refreshOrders,
    createOrder: createOrderMutation.mutateAsync,
    isCreatingOrder: createOrderMutation.isPending,
    cancelOrder: cancelOrderMutation.mutateAsync,
    isCancellingOrder: cancelOrderMutation.isPending,
  };
}
