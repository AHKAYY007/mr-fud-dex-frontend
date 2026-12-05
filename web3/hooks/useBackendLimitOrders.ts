"use client";
/* eslint-disable no-restricted-syntax -- Web3 and EIP-712 typing require type assertions */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  limitSwapClient,
  limitSwapKy,
  readApiErrorMessage,
} from "@/lib/api/mrfud/client";
import { useAccount, useSignMessage, useSignTypedData } from "wagmi";
import { isAddress, isAddressEqual, parseUnits } from "viem";
import { HTTPError } from "ky";
import { useBackendAuth } from "./useBackendAuth";
import toast from "react-hot-toast";
import { formatErrorMessage } from "@/lib/utils/errorHandler";

export interface CreateLimitOrderParams {
  makerAsset: string;
  takerAsset: string;
  makerAmount: string;
  takerAmount: string;
  makerDecimals: number;
  takerDecimals: number;
  expireTime: string; // timestamp in ms string
  priceType?: "cap" | "market" | "exactIn" | "exactOut";
  priceAdjustmentPercent?: number;
  targetPrice?: string;
  targetPriceType?: "price" | "marketCap";
  targetTokenSymbol?: string;
  referrer?: string;
  referrerFee?: number;
  onStatusUpdate?: (
    status: "awaiting_wallet" | "submitting" | "confirmed",
    detail?: string,
  ) => void;
}

export interface BackendLimitOrder {
  id?: string | number;
  orderId?: number;
  providerOrderId?: number;
  orderHash?: string;
  maker?: string;
  makerAsset: string;
  takerAsset: string;
  makerAmount?: string;
  takerAmount?: string;
  makingAmount?: string;
  takingAmount?: string;
  makerAssetDecimals?: number;
  takerAssetDecimals?: number;
  makerDecimals?: number;
  takerDecimals?: number;
  expireTime?: string;
  expiredAt?: number | string;
  status: "open" | "filled" | "cancelled" | "expired" | number | string;
  createdAt?: number | string;
  signature?: string;
  makerTokenSymbol?: string;
  takerTokenSymbol?: string;
  makerAssetSymbol?: string;
  takerAssetSymbol?: string;
  targetPrice?: string;
  targetPriceType?: "price" | "marketCap";
  targetTokenSymbol?: string;
}

export interface PreparedLimitOrderResponse {
  makerAsset?: string;
  takerAsset?: string;
  makerAmount?: string;
  takerAmount?: string;
  expireTime?: string;
  orderMaker?: string;
  orderHash?: string;
  message?: string;
  typedData?:
    | {
        domain?: Record<string, unknown>;
        types?: Record<string, unknown>;
        primaryType?: string;
        message?: Record<string, unknown>;
      }
    | string;
}

function normalizeDomain(
  domain?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!domain) return undefined;
  const numChainId = Number(domain.chainId);
  return {
    ...domain,
    ...(domain.chainId !== undefined && !Number.isNaN(numChainId)
      ? { chainId: numChainId }
      : {}),
  };
}

function matchesOrderHash(order: BackendLimitOrder, normalizedHash: string) {
  return order.orderHash?.toLowerCase() === normalizedHash;
}

export function useBackendLimitOrders() {
  const { address, isConnected, chainId } = useAccount();
  const isTestnet = chainId === 97;
  const { isAuthenticated, authenticate } = useBackendAuth();
  const queryClient = useQueryClient();
  const { signMessageAsync } = useSignMessage();
  const { signTypedDataAsync } = useSignTypedData();

  // A session can expire between connecting and placing the order. ky rejects
  // non-2xx responses, so both requests sign in again once on a 401 and replay
  // the request instead of surfacing an authentication error to the user.
  const postWithSessionRetry = async (request: () => Promise<Response>) => {
    try {
      return await request();
    } catch (error) {
      const status = error instanceof HTTPError ? error.response.status : null;
      if (status !== 401 || !(await authenticate())) throw error;
      return await request();
    }
  };

  // Query authenticated user's limit orders
  const {
    data: orders,
    isLoading: isLoadingOrders,
    isRefetching: isRefetchingOrders,
    refetch: refetchOrders,
  } = useQuery<BackendLimitOrder[]>({
    queryKey: ["backend-limit-orders", address, isTestnet],
    queryFn: async () => {
      if (!isConnected || !address || !isAuthenticated) return [];
      try {
        const res = await limitSwapClient.get({
          path: "/limit-orders",
          query: {
            network: isTestnet ? "testnet" : "mainnet",
          },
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
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const refreshOrders = async () => {
    if (!isConnected || !address) return [];
    try {
      const res = await limitSwapClient.get({
        path: "/limit-orders",
        query: {
          network: isTestnet ? "testnet" : "mainnet",
        },
      });
      const json = await res.json();
      const orderList = (
        Array.isArray(json) ? json : (json.data ?? [])
      ) as BackendLimitOrder[];
      queryClient.setQueryData(
        ["backend-limit-orders", address, isTestnet],
        orderList,
      );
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

      const mappedPriceType: "exactIn" | "exactOut" =
        params.priceType === "exactOut" ? "exactOut" : "exactIn";

      // 1. Prepare order from backend
      const preparePayload = {
        makerAsset: params.makerAsset,
        takerAsset: params.takerAsset,
        makerAmount: params.makerAmount,
        takerAmount: params.takerAmount,
        makerDecimals: params.makerDecimals,
        takerDecimals: params.takerDecimals,
        expireTime: params.expireTime,
        priceType: mappedPriceType,
        ...(params.priceAdjustmentPercent !== undefined && {
          priceAdjustmentPercent: params.priceAdjustmentPercent,
        }),
        ...(params.targetPrice && { targetPrice: params.targetPrice }),
        ...(params.targetPriceType && {
          targetPriceType: params.targetPriceType,
        }),
        ...(params.targetTokenSymbol && {
          targetTokenSymbol: params.targetTokenSymbol,
        }),
      };

      const requestPreparedOrder = () =>
        limitSwapClient.post({
          path: "/limit-orders/prepare",
          query: {
            network: isTestnet ? "testnet" : "mainnet",
          },
          json: preparePayload,
        });

      const prepareOrder = async () => {
        const res = await postWithSessionRetry(requestPreparedOrder);

        if (!res.ok) {
          throw new Error(
            await readApiErrorMessage(
              res,
              "Failed to prepare limit order with server.",
            ),
          );
        }

        const raw = (await res.json()) as
          | PreparedLimitOrderResponse
          | { data?: PreparedLimitOrderResponse; message?: string };

        const order = (
          raw && typeof raw === "object" && "data" in raw && raw.data
            ? raw.data
            : raw
        ) as PreparedLimitOrderResponse;

        return { rawPrepared: raw, prepared: order };
      };

      const namesAnotherWallet = (maker?: string) =>
        Boolean(
          address &&
          maker &&
          isAddress(maker) &&
          !isAddressEqual(maker, address),
        );

      let { rawPrepared, prepared } = await prepareOrder();

      // A cached server session can belong to the previously connected wallet.
      // Prepare then names that wallet, and a signature from the currently
      // connected wallet can never verify against it. Sign in again for the
      // connected address and prepare once more.
      if (namesAnotherWallet(prepared.orderMaker)) {
        if (!(await authenticate())) {
          throw new Error(
            "Please sign in with the wallet that is placing the order.",
          );
        }
        ({ rawPrepared, prepared } = await prepareOrder());
        if (namesAnotherWallet(prepared.orderMaker)) {
          throw new Error(
            "Could not refresh your wallet session. Reconnect your wallet and try again.",
          );
        }
      }

      // Extract EIP-712 typed data if returned
      const rawTypedData =
        prepared?.typedData ??
        (typeof rawPrepared === "object" &&
        rawPrepared &&
        "typedData" in rawPrepared
          ? (rawPrepared as { typedData?: unknown }).typedData
          : undefined);

      let typedDataObj:
        | {
            domain?: Record<string, unknown>;
            types?: Record<string, unknown>;
            primaryType?: string;
            message?: Record<string, unknown>;
          }
        | undefined;

      if (rawTypedData) {
        if (typeof rawTypedData === "string") {
          try {
            typedDataObj = JSON.parse(rawTypedData);
          } catch {
            // ignore JSON parse error
          }
        } else if (typeof rawTypedData === "object" && rawTypedData !== null) {
          typedDataObj = rawTypedData as typeof typedDataObj;
        }
      }

      // Base unit computation for amounts (OpenOcean / backend expects base units)
      const makerAmountBase =
        prepared.makerAmount && /^\d+$/.test(prepared.makerAmount)
          ? prepared.makerAmount
          : parseUnits(params.makerAmount, params.makerDecimals).toString();

      const takerAmountBase =
        prepared.takerAmount && /^\d+$/.test(prepared.takerAmount)
          ? prepared.takerAmount
          : parseUnits(params.takerAmount, params.takerDecimals).toString();

      const expireTime = prepared.expireTime || params.expireTime;
      const makerAsset = prepared.makerAsset || params.makerAsset;
      const takerAsset = prepared.takerAsset || params.takerAsset;

      // 2. Sign prepared message with wallet
      params.onStatusUpdate?.(
        "awaiting_wallet",
        "Please sign the order in your wallet",
      );

      let signature: string;

      if (
        typedDataObj &&
        typedDataObj.domain &&
        typedDataObj.types &&
        typedDataObj.message
      ) {
        const primaryType =
          typedDataObj.primaryType ||
          Object.keys(typedDataObj.types).find((k) => k !== "EIP712Domain") ||
          "Order";

        const typesWithoutDomain = { ...typedDataObj.types };
        delete typesWithoutDomain.EIP712Domain;

        const domain = normalizeDomain(typedDataObj.domain);

        signature = await signTypedDataAsync({
          account: address,
          domain: domain as any,
          types: typesWithoutDomain as any,
          primaryType: primaryType as any,
          message: typedDataObj.message as any,
        });
      } else {
        // The backend only accepts an EIP-712 signature for mainnet limit
        // orders. Signing anything else here would fail verification, so stop
        // with an actionable message instead.
        throw new Error(
          "The server did not return signable order data. Please prepare the order again.",
        );
      }

      // 3. Immediately transition to submitting state once signature is obtained
      params.onStatusUpdate?.("submitting", "Submitting limit order...");
      const toastId = toast.loading("Submitting limit order...", {
        id: "limit-order-progress",
      });

      const orderHash =
        prepared.orderHash ||
        (rawPrepared &&
        typeof rawPrepared === "object" &&
        "orderHash" in rawPrepared &&
        typeof rawPrepared.orderHash === "string"
          ? rawPrepared.orderHash
          : undefined);

      if (!orderHash) {
        throw new Error(
          "Failed to retrieve orderHash from prepared limit order.",
        );
      }

      try {
        // 4. Submit signed limit order
        const submitPayload = {
          orderHash,
          signature,
          makerAsset,
          takerAsset,
          makerAmount: makerAmountBase,
          takerAmount: takerAmountBase,
          expireTime,
          ...(params.referrer && { referrer: params.referrer }),
          ...(params.referrerFee !== undefined && {
            referrerFee: params.referrerFee,
          }),
        };

        const requestOrderSubmission = () =>
          limitSwapClient.post({
            path: "/limit-orders",
            query: {
              network: isTestnet ? "testnet" : "mainnet",
            },
            json: submitPayload,
          });

        const createRes = await postWithSessionRetry(requestOrderSubmission);

        if (!createRes.ok) {
          throw new Error(
            await readApiErrorMessage(
              createRes,
              "Failed to submit limit order.",
            ),
          );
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
    onError: () => {
      // The parent action handler in performLimitOrder manages user-facing error feedback.
      toast.dismiss("limit-order-progress");
    },
  });

  // Cancel limit order
  const cancelOrderMutation = useMutation({
    mutationFn: async (
      orderOrTarget:
        string | { orderHash?: string; orderId?: number; id?: string },
    ) => {
      let orderHash = "";
      if (typeof orderOrTarget === "string") {
        orderHash = orderOrTarget.trim();
      } else if (
        orderOrTarget?.orderHash &&
        /^0x[a-fA-F0-9]{64}$/.test(orderOrTarget.orderHash.trim())
      ) {
        orderHash = orderOrTarget.orderHash.trim();
      } else if (
        orderOrTarget?.id &&
        /^0x[a-fA-F0-9]{64}$/.test(orderOrTarget.id.trim())
      ) {
        orderHash = orderOrTarget.id.trim();
      }

      const orderId =
        typeof orderOrTarget === "object" ? orderOrTarget.orderId : undefined;

      if (!orderHash) {
        throw new Error("Invalid order hash for cancellation.");
      }

      let signature: string;

      if (isTestnet) {
        // Testnet uses standard message signing
        const cancelMessage = `orderHash:\n${orderHash}`;
        signature = await signMessageAsync({ message: cancelMessage });
      } else {
        // Mainnet gasless cancellation via KyberSwap EIP-712 typedData
        const prepRes = await limitSwapClient.post({
          path: "/limit-orders/cancel/prepare",
          query: {
            network: "mainnet",
          },
          json: {
            orderHash,
            ...(orderId !== undefined ? { orderId } : {}),
          },
        });

        if (!prepRes.ok) {
          throw new Error(
            await readApiErrorMessage(
              prepRes,
              "Failed to prepare cancellation signature.",
            ),
          );
        }

        const prepData = await prepRes.json();
        const rawTypedData =
          typeof prepData === "object" &&
          prepData !== null &&
          "typedData" in prepData
            ? (prepData as { typedData?: unknown }).typedData
            : undefined;

        let typedDataObj:
          | {
              domain?: Record<string, unknown>;
              types?: Record<string, unknown>;
              primaryType?: string;
              message?: Record<string, unknown>;
            }
          | undefined;

        if (typeof rawTypedData === "string") {
          try {
            typedDataObj = JSON.parse(rawTypedData);
          } catch {
            // ignore JSON parse error
          }
        } else if (typeof rawTypedData === "object" && rawTypedData !== null) {
          typedDataObj = rawTypedData as typeof typedDataObj;
        }

        if (
          !typedDataObj?.types ||
          !typedDataObj.domain ||
          !typedDataObj.message
        ) {
          throw new Error("Invalid cancellation typedData from server.");
        }

        const primaryType =
          typedDataObj.primaryType ||
          (typedDataObj.types.CancelOrder ? "CancelOrder" : "Order");

        const typesWithoutDomain = { ...typedDataObj.types };
        delete typesWithoutDomain.EIP712Domain;

        const domain = normalizeDomain(typedDataObj.domain);

        signature = await signTypedDataAsync({
          account: address,
          domain: domain as any,
          types: typesWithoutDomain as any,
          primaryType: primaryType as any,
          message: typedDataObj.message as any,
        });
      }

      const cancelRes = await limitSwapClient.post({
        path: "/limit-orders/cancel",
        query: {
          network: isTestnet ? "testnet" : "mainnet",
        },
        json: {
          orderHash,
          signature,
        },
      });

      if (!cancelRes.ok) {
        throw new Error(
          await readApiErrorMessage(
            cancelRes,
            "Failed to submit cancellation.",
          ),
        );
      }

      const result = await cancelRes.json();
      return result;
    },
    onSuccess: (_data, variables) => {
      const orderId =
        typeof variables === "object" ? variables.orderId : undefined;
      const orderHash =
        typeof variables === "string" ? variables : variables?.orderHash;
      const orderLabel = orderId
        ? `Order #${orderId}`
        : orderHash
          ? `order ${orderHash.slice(0, 6)}...${orderHash.slice(-4)}`
          : "Limit order";
      toast.success(
        `Gasless cancellation submitted for ${orderLabel}. It can take up to a few minutes to confirm.`,
      );
      queryClient.invalidateQueries({ queryKey: ["backend-limit-orders"] });
    },
    onError: (err: unknown) => {
      const msg = formatErrorMessage(
        err,
        "Failed to cancel order. Please try again.",
      );
      toast.error(msg);
    },
  });

  const deleteOrderMutation = useMutation({
    mutationFn: async (orderHash: string) => {
      const res = await limitSwapKy.delete(`limit-orders/${orderHash}`, {
        searchParams: { network: isTestnet ? "testnet" : "mainnet" },
      });
      if (!res.ok) {
        throw new Error(
          await readApiErrorMessage(res, "Failed to delete order history."),
        );
      }
      return res.json().catch(() => undefined);
    },
    onMutate: async (orderHash) => {
      // Drop the row as soon as the button is clicked, then reconcile with the
      // server. Only the current wallet/network list is touched.
      const queryKey = ["backend-limit-orders", address, isTestnet] as const;
      await queryClient.cancelQueries({ queryKey });
      const normalized = orderHash.toLowerCase();
      const removed = queryClient
        .getQueryData<BackendLimitOrder[]>(queryKey)
        ?.find((order) => matchesOrderHash(order, normalized));

      queryClient.setQueryData<BackendLimitOrder[]>(queryKey, (current) =>
        current?.filter((order) => !matchesOrderHash(order, normalized)),
      );
      return { queryKey, removed };
    },
    onError: (err: unknown, orderHash, context) => {
      const normalized = orderHash.toLowerCase();
      const removed = context?.removed;
      const queryKey = context?.queryKey;
      if (removed && queryKey) {
        queryClient.setQueryData<BackendLimitOrder[]>(queryKey, (current) => {
          if (!current) return current;
          const alreadyThere = current.some((item) =>
            matchesOrderHash(item, normalized),
          );
          return alreadyThere ? current : [removed, ...current];
        });
      }
      const msg = formatErrorMessage(err, "Failed to delete order history.");
      toast.error(msg);
    },
    onSuccess: () => {
      toast.success("Order removed from history.");
      queryClient.invalidateQueries({
        queryKey: ["backend-limit-orders", address, isTestnet],
      });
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
    deleteOrder: deleteOrderMutation.mutateAsync,
    isDeletingOrder: deleteOrderMutation.isPending,
  };
}
