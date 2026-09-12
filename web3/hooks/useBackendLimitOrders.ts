"use client";
/* eslint-disable no-restricted-syntax -- Web3 and EIP-712 typing require type assertions */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { limitSwapClient } from "@/lib/api/mrfud/client";
import { useAccount, useSignTypedData, useSignMessage } from "wagmi";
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
  domain: {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: `0x${string}`;
  };
  types: Record<string, Array<{ name: string; type: string }>>;
  primaryType?: string;
  message: Record<string, unknown>;
  makingAmount?: string;
  takingAmount?: string;
}

export function useBackendLimitOrders() {
  const { address, isConnected } = useAccount();
  const { isAuthenticated } = useBackendAuth();
  const queryClient = useQueryClient();
  const { signTypedDataAsync } = useSignTypedData();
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
      // 1. Prepare typed order from backend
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

      const prepared = (await prepRes.json()) as PreparedLimitOrderResponse;

      // 2. Sign prepared EIP-712 typed order with wallet
      const signature = await signTypedDataAsync({
        domain: prepared.domain,
        types: prepared.types,
        primaryType: prepared.primaryType || "Order",
        message: prepared.message,
      });

      // 3. Submit signed limit order
      const createRes = await limitSwapClient.post({
        path: "/limit-orders",
        json: {
          makerAsset: params.makerAsset,
          takerAsset: params.takerAsset,
          makerAmount: prepared.makingAmount || params.makerAmount,
          takerAmount: prepared.takingAmount || params.takerAmount,
          expireTime: params.expireTime,
          signature,
          referrer: params.referrer,
          referrerFee: params.referrerFee,
        },
      });

      const result = await createRes.json();
      return result;
    },
    onSuccess: () => {
      toast.success("Limit order successfully created and indexed!");
      queryClient.invalidateQueries({ queryKey: ["backend-limit-orders"] });
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Failed to submit limit order: ${msg}`);
    },
  });

  // Cancel limit order
  const cancelOrderMutation = useMutation({
    mutationFn: async (orderHash: string) => {
      // Sign cancellation payload
      const cancelMessage = `Cancel Limit Order: ${orderHash}`;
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
