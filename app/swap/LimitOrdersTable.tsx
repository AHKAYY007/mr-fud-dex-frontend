"use client";

import React from "react";
import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import {
  useBackendLimitOrders,
  BackendLimitOrder,
} from "@/web3/hooks/useBackendLimitOrders";
import { useLimitOrderStore, LimitOrder } from "@/store/limitOrderStore";
import { formatMarketCap, toPlainString } from "@/lib/utils";
import TokenIcon from "@/components/TokenIcon";
import {
  resolveTokenSymbol,
  resolveLimitOrderType,
} from "@/lib/utils/tokenMeta";
import toast from "react-hot-toast";

interface LimitOrdersTableProps {
  onClose?: () => void;
}

function formatOrderAmount(amount?: string, decimals = 18) {
  if (!amount) return "0";
  if (/^\d+$/.test(amount) && amount.length > 8) {
    try {
      const formatted = formatUnits(BigInt(amount), decimals);
      const parsed = parseFloat(formatted);
      return parsed > 0
        ? parsed < 0.0001
          ? toPlainString(formatted)
          : parsed.toLocaleString(undefined, { maximumFractionDigits: 6 })
        : toPlainString(formatted);
    } catch {
      return toPlainString(amount);
    }
  }
  const parsed = parseFloat(amount);
  return isNaN(parsed)
    ? toPlainString(amount)
    : parsed < 0.0001 && parsed > 0
      ? toPlainString(amount)
      : parsed.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

function formatOrderTimestamp(timestamp?: number) {
  if (!timestamp) return "";
  const ms = timestamp > 10_000_000_000 ? timestamp : timestamp * 1000;
  const d = new Date(ms);
  if (isNaN(d.getTime())) return "";
  const day = d.getDate();
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const mins = String(d.getMinutes()).padStart(2, "0");
  const secs = String(d.getSeconds()).padStart(2, "0");
  return `${day} ${month}, ${year} . ${hours}:${mins}:${secs} (+01)`;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onClose?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class LimitOrdersErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn("LimitOrders error caught by boundary:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full bg-[#031C32] border border-white/10 rounded-[20px] p-4 flex flex-col gap-3 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="text-xs font-bold text-white">History</span>
            {this.props.onClose && (
              <button
                onClick={this.props.onClose}
                className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-gray-300 hover:text-white transition-colors text-xs"
              >
                ✕
              </button>
            )}
          </div>
          <div className="py-6 flex flex-col items-center justify-center text-center gap-2">
            <p className="text-gray-300 text-xs font-medium">
              Unable to load limit orders from the current wallet RPC provider.
            </p>
            <button
              onClick={this.handleRetry}
              className="mt-2 px-3.5 py-1.5 bg-[#00C3FE] hover:bg-[#00b0e5] text-black font-semibold rounded-lg text-xs transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function LimitOrdersTableInternal({
  onClose: _onClose,
}: LimitOrdersTableProps) {
  const { address, isConnected } = useAccount();

  // Backend orders & live cancel
  const {
    orders: backendOrders,
    isLoadingOrders,
    cancelOrder: cancelBackendOrder,
    deleteOrder: deleteBackendOrder,
  } = useBackendLimitOrders();

  const [cancellingOrderId, setCancellingOrderId] = React.useState<
    string | number | null
  >(null);
  const [deletingOrderId, setDeletingOrderId] = React.useState<string | null>(
    null,
  );
  // Backend rows disappear through the query cache, while local mirrors are
  // only removed from the store after the backend confirms the delete.
  const [pendingDeleteHashes, setPendingDeleteHashes] = React.useState<
    Set<string>
  >(() => new Set());
  // Local fallback store
  const storeOrders = useLimitOrderStore((state) => state.orders);
  const cancelLocalOrder = useLimitOrderStore((state) => state.cancelOrder);
  const removeLocalOrder = useLimitOrderStore((state) => state.removeOrder);

  const localOrders = React.useMemo(() => {
    if (!address) return storeOrders || [];
    const normalized = address.toLowerCase();
    return (storeOrders || []).filter(
      (o) =>
        o.walletAddress === "all" ||
        o.walletAddress.toLowerCase() === normalized,
    );
  }, [storeOrders, address]);

  const [currentTimestamp, setCurrentTimestamp] = React.useState<number>(0);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentTimestamp(Date.now());
    }, 0);
    return () => clearTimeout(timer);
  }, [backendOrders, localOrders]);

  // Combine backend orders with local orders
  const allOrders: Array<LimitOrder & { backendOrderHash?: string }> =
    React.useMemo(() => {
      const safeBackend = Array.isArray(backendOrders) ? backendOrders : [];
      const safeLocal = Array.isArray(localOrders) ? localOrders : [];

      const formattedBackend: Array<
        LimitOrder & { backendOrderHash?: string }
      > = safeBackend.map((bo: BackendLimitOrder, idx: number) => {
        const rawMaking = bo.makerAmount || bo.makingAmount || "0";
        const rawTaking = bo.takerAmount || bo.takingAmount || "0";
        const makerDecimals = bo.makerDecimals ?? bo.makerAssetDecimals ?? 18;
        const takerDecimals = bo.takerDecimals ?? bo.takerAssetDecimals ?? 18;

        const sellAmountFormatted = formatOrderAmount(rawMaking, makerDecimals);
        const buyAmountFormatted = formatOrderAmount(rawTaking, takerDecimals);

        const makerSymbol =
          bo.makerTokenSymbol ||
          bo.makerAssetSymbol ||
          resolveTokenSymbol(bo.makerAsset) ||
          "TOKEN";
        const takerSymbol =
          bo.takerTokenSymbol ||
          bo.takerAssetSymbol ||
          resolveTokenSymbol(bo.takerAsset) ||
          "TOKEN";

        const orderType = resolveLimitOrderType(makerSymbol, takerSymbol);

        const extractedOrderId =
          typeof bo.orderId === "number"
            ? bo.orderId
            : typeof bo.providerOrderId === "number"
              ? bo.providerOrderId
              : typeof bo.id === "number"
                ? bo.id
                : typeof bo.id === "string" && /^\d+$/.test(bo.id)
                  ? Number(bo.id)
                  : undefined;

        let expiryStr = "N/A";
        const rawExpiry = bo.expireTime || bo.expiredAt;
        if (rawExpiry) {
          const num = Number(rawExpiry);
          const d =
            !isNaN(num) && num > 0
              ? new Date(num > 10_000_000_000 ? num : num * 1000)
              : new Date(rawExpiry);
          if (!isNaN(d.getTime())) {
            expiryStr = formatOrderTimestamp(d.getTime());
          }
        }

        let status: LimitOrder["status"] = "open";
        const normalizedStatus =
          typeof bo.status === "string" ? bo.status.toLowerCase() : bo.status;
        if (
          normalizedStatus === "filled" ||
          normalizedStatus === 2 ||
          normalizedStatus === "completed"
        ) {
          status = "filled";
        } else if (normalizedStatus === "expired") {
          status = "expired";
        } else if (
          normalizedStatus === "cancelled" ||
          normalizedStatus === "canceled" ||
          normalizedStatus === 3
        ) {
          status = "cancelled";
        } else if (
          normalizedStatus === "open" ||
          normalizedStatus === "active" ||
          normalizedStatus === "submitted" ||
          normalizedStatus === 1
        ) {
          // Check if timestamp already passed the expiry time
          if (rawExpiry && currentTimestamp > 0) {
            const num = Number(rawExpiry);
            const expiryTimestampMs =
              !isNaN(num) && num > 0
                ? num > 10_000_000_000
                  ? num
                  : num * 1000
                : new Date(rawExpiry).getTime();
            if (
              !isNaN(expiryTimestampMs) &&
              expiryTimestampMs > 0 &&
              expiryTimestampMs <= currentTimestamp
            ) {
              status = "expired";
            } else {
              status = "open";
            }
          } else {
            status = "open";
          }
        } else {
          status = "cancelled";
        }

        let createdAtMs = 0;
        const rawCreatedAt = bo.createdAt;
        if (rawCreatedAt !== undefined && rawCreatedAt !== null) {
          const num = Number(rawCreatedAt);
          if (!isNaN(num) && num > 0) {
            createdAtMs = num > 10_000_000_000 ? num : num * 1000;
          } else {
            const parsed = new Date(rawCreatedAt).getTime();
            if (!isNaN(parsed) && parsed > 0) {
              createdAtMs = parsed;
            }
          }
        }

        return {
          id: bo.orderHash || String(bo.id || `be-order-${idx}`),
          orderId: extractedOrderId,
          backendOrderHash: bo.orderHash,
          txHash: bo.orderHash,
          orderHash: bo.orderHash,
          walletAddress: bo.maker || address || "",
          orderType,
          sellTokenSymbol: makerSymbol,
          sellTokenAddress: bo.makerAsset,
          buyTokenSymbol: takerSymbol,
          buyTokenAddress: bo.takerAsset,
          sellAmount: sellAmountFormatted,
          buyAmount: buyAmountFormatted,
          targetPrice: bo.targetPrice || "",
          targetPriceType: bo.targetPriceType,
          targetTokenSymbol: bo.targetTokenSymbol,
          expiry: expiryStr,
          status,
          createdAt: createdAtMs,
        };
      });

      const backendHashes = new Set(
        formattedBackend.flatMap((o) => {
          if (!o.backendOrderHash) return [];
          const lower = o.backendOrderHash.toLowerCase();
          const clean = lower.replace(/^0x/, "");
          return [lower, `0x${clean}`, clean];
        }),
      );

      const nonDuplicateLocal = safeLocal
        .filter((lo) => {
          const orderHash = lo.orderHash?.toLowerCase();
          if (!orderHash) return true;
          const clean = orderHash.replace(/^0x/, "");
          return (
            !backendHashes.has(orderHash) &&
            !backendHashes.has(`0x${clean}`) &&
            !backendHashes.has(clean) &&
            !pendingDeleteHashes.has(orderHash) &&
            !pendingDeleteHashes.has(`0x${clean}`) &&
            !pendingDeleteHashes.has(clean)
          );
        })
        .map((lo) => {
          // Also check if any standalone local order has passed its expiry
          if (lo.status === "open" && lo.expiry && currentTimestamp > 0) {
            const num = Number(lo.expiry);
            const expiryTimestampMs =
              !isNaN(num) && num > 0
                ? num > 10_000_000_000
                  ? num
                  : num * 1000
                : new Date(lo.expiry).getTime();
            if (
              !isNaN(expiryTimestampMs) &&
              expiryTimestampMs > 0 &&
              expiryTimestampMs <= currentTimestamp
            ) {
              return { ...lo, status: "expired" as const };
            }
          }
          return lo;
        });

      return [...formattedBackend, ...nonDuplicateLocal].sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
      );
    }, [
      backendOrders,
      localOrders,
      address,
      pendingDeleteHashes,
      currentTimestamp,
    ]);

  const handleCancel = async (
    order: LimitOrder & { backendOrderHash?: string; orderId?: number },
  ) => {
    const targetKey = order.orderId ?? order.backendOrderHash ?? order.id;
    setCancellingOrderId(targetKey);
    try {
      if (order.backendOrderHash) {
        await cancelBackendOrder({
          orderHash: order.backendOrderHash,
          orderId: order.orderId,
        });
      } else {
        cancelLocalOrder(order.id);
        toast.success(
          `Cancelled limit order for ${order.sellTokenSymbol} → ${order.buyTokenSymbol}`,
        );
      }
    } catch {
      // Error toast is handled in hook
    } finally {
      setCancellingOrderId(null);
    }
  };

  const handleDelete = async (
    order: LimitOrder & { backendOrderHash?: string; orderId?: number },
  ) => {
    // Purely local orders have no backend counterpart, so removing them is the
    // whole operation.
    if (!order.backendOrderHash) {
      removeLocalOrder(order.id);
      toast.success("Order removed from history.");
      return;
    }

    const orderHash = order.backendOrderHash;
    const normalizedHash = orderHash.toLowerCase();
    setDeletingOrderId(orderHash);
    setPendingDeleteHashes((current) => new Set(current).add(normalizedHash));

    try {
      await deleteBackendOrder(orderHash);
      for (const localOrder of localOrders) {
        if (localOrder.orderHash?.toLowerCase() === normalizedHash) {
          removeLocalOrder(localOrder.id);
        }
      }
    } catch {
      // The hook shows the error. Clearing the pending hash restores the local
      // mirror, and the mutation restores the cached backend row.
    } finally {
      setPendingDeleteHashes((current) => {
        const next = new Set(current);
        next.delete(normalizedHash);
        return next;
      });
      setDeletingOrderId(null);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Order hash copied to clipboard!");
  };

  return (
    <div className="w-full flex flex-col gap-2.5 animate-in fade-in duration-200">
      {/* Header */}
      <div className="w-full flex items-center justify-between py-1">
        <span className="font-['Geist'] text-white text-base md:text-lg font-medium">
          History
        </span>
      </div>

      {/* Orders List matching Figma Frame 1000003209 */}
      {isLoadingOrders ? (
        <div className="w-full bg-[#154A7E] rounded-[11px] py-8 flex flex-col items-center justify-center text-center gap-1.5 shadow-md">
          <span className="text-gray-400 text-xs animate-pulse">
            Loading orders...
          </span>
        </div>
      ) : allOrders.length === 0 ? (
        <div className="w-full bg-[#154A7E] rounded-[11px] py-8 flex flex-col items-center justify-center text-center gap-1.5 shadow-md">
          <span className="text-gray-300 text-xs">
            No limit orders or history found.
          </span>
          {!isConnected && (
            <span className="text-[11px] text-gray-400">
              Connect your wallet to see your active orders.
            </span>
          )}
        </div>
      ) : (
        <div className="w-full flex flex-col gap-2.5">
          {/* Limit Orders (Open, Filled, Cancelled) */}
          {allOrders.map((order) => {
            const hash =
              order.txHash ||
              order.backendOrderHash ||
              order.orderHash ||
              (order.id.startsWith("0x") ? order.id : undefined);

            const displayHash = hash || order.walletAddress || "";
            const sellAmountNum = parseFloat(
              order.sellAmount.replace(/,/g, ""),
            );
            const buyAmountNum = parseFloat(order.buyAmount.replace(/,/g, ""));
            const exchangeRate =
              Number.isFinite(sellAmountNum) &&
              sellAmountNum > 0 &&
              Number.isFinite(buyAmountNum)
                ? buyAmountNum / sellAmountNum
                : 0;
            const exchangeRateLabel =
              exchangeRate >= 1
                ? exchangeRate.toLocaleString(undefined, {
                    maximumFractionDigits: 6,
                  })
                : exchangeRate > 0
                  ? exchangeRate.toPrecision(4)
                  : "0";

            const targetKey =
              order.orderId ?? order.backendOrderHash ?? order.id;
            const isThisOrderCancelling = cancellingOrderId === targetKey;
            const isThisOrderDeleting =
              deletingOrderId === (order.backendOrderHash ?? order.id);

            return (
              <div
                key={order.id}
                className="w-full bg-[#154A7E] rounded-[11px] p-[14px_13px] flex flex-col gap-2.5 shadow-md hover:bg-[#1a558f] transition-all"
              >
                {/* 1. Top Header Row: Status Badge, Order ID, Order Type & Actions */}
                <div className="w-full flex items-center justify-between gap-2 flex-wrap">
                  {/* Status, Order ID & Type Pills */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {order.status === "open" ? (
                      <div className="border border-[#008C3B] rounded-[90px] px-2 py-0.5 flex items-center gap-1">
                        <span className="w-1 h-1 rounded-full bg-[#00FF6C]" />
                        <span className="font-['Geist'] text-[9px] text-[#00FF6C] font-normal leading-none">
                          Open
                        </span>
                      </div>
                    ) : order.status === "filled" ? (
                      <div className="border border-[#777777] rounded-[90px] px-2 py-0.5 flex items-center gap-1">
                        <span className="w-1 h-1 rounded-full bg-[#F0F0F0]" />
                        <span className="font-['Geist'] text-[9px] text-[#F0F0F0] font-normal leading-none">
                          Filled
                        </span>
                      </div>
                    ) : order.status === "expired" ? (
                      <div className="border border-amber-500/50 rounded-[90px] px-2 py-0.5 flex items-center gap-1">
                        <span className="w-1 h-1 rounded-full bg-amber-400" />
                        <span className="font-['Geist'] text-[9px] text-amber-400 font-normal leading-none">
                          Expired
                        </span>
                      </div>
                    ) : (
                      <div className="border border-red-500/50 rounded-[90px] px-2 py-0.5 flex items-center gap-1">
                        <span className="w-1 h-1 rounded-full bg-red-400" />
                        <span className="font-['Geist'] text-[9px] text-red-400 font-normal leading-none">
                          Cancelled
                        </span>
                      </div>
                    )}

                    {order.orderId !== undefined && (
                      <div
                        title={`KyberSwap Order ID: ${order.orderId}`}
                        className="border border-[#2582C9]/60 bg-[#2582C9]/20 rounded-[90px] px-2 py-0.5 flex items-center"
                      >
                        <span className="font-['Geist'] text-[9px] text-[#87DDFF] font-medium font-mono leading-none">
                          Order #{order.orderId}
                        </span>
                      </div>
                    )}

                    <div className="border border-white/10 bg-white/5 rounded-[90px] px-2 py-0.5 flex items-center">
                      <span className="font-['Geist'] text-[9px] text-white/90 font-medium leading-none">
                        {order.orderType}
                      </span>
                    </div>
                  </div>

                  {/* Actions: Cancel, View on BscScan & Copy */}
                  <div className="flex items-center gap-1 shrink-0">
                    {order.status === "open" && (
                      <button
                        type="button"
                        onClick={() => handleCancel(order)}
                        disabled={
                          isThisOrderCancelling ||
                          (cancellingOrderId !== null && !isThisOrderCancelling)
                        }
                        title={`Cancel Limit Order${order.orderId !== undefined ? ` #${order.orderId}` : ""}`}
                        className="px-2 py-0.5 rounded bg-red-500/20 hover:bg-red-500/30 text-red-300 text-[9px] font-medium transition-colors border border-red-500/30 mr-0.5 cursor-pointer disabled:opacity-50"
                      >
                        {isThisOrderCancelling ? "Cancelling..." : "Cancel"}
                      </button>
                    )}

                    {(order.status === "cancelled" ||
                      order.status === "expired") && (
                      <button
                        type="button"
                        onClick={() => handleDelete(order)}
                        disabled={isThisOrderDeleting}
                        title="Delete this order from history"
                        className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-gray-200 text-[9px] font-medium transition-colors border border-white/15 mr-0.5 cursor-pointer disabled:opacity-50"
                      >
                        {isThisOrderDeleting ? "Deleting..." : "Delete"}
                      </button>
                    )}

                    {/* Direct BscScan Link */}
                    {displayHash && (
                      <a
                        href={
                          displayHash.startsWith("0x")
                            ? `https://bscscan.com/tx/${displayHash}`
                            : `https://bscscan.com/search?q=${displayHash}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        title="View transaction on BscScan"
                        className="h-5 px-1.5 rounded-full bg-[#2582C9] hover:bg-[#2e91db] active:scale-95 flex items-center gap-1 text-[#00C3FE] hover:text-white transition-all cursor-pointer font-['Inter'] text-[9px] font-medium"
                      >
                        <span>
                          {displayHash.startsWith("0x")
                            ? `${displayHash.slice(0, 4)}...${displayHash.slice(-3)}`
                            : "View"}
                        </span>
                        <svg
                          width="9"
                          height="9"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          <polyline points="15 3 21 3 21 9" />
                          <line x1="10" y1="14" x2="21" y2="3" />
                        </svg>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => copyToClipboard(displayHash || order.id)}
                      title="Copy Order Hash / Link"
                      className="w-5 h-5 rounded-full bg-[#2582C9] hover:bg-[#2e91db] active:scale-95 flex items-center justify-center text-[#00C3FE] hover:text-white transition-all cursor-pointer"
                    >
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect
                          x="9"
                          y="9"
                          width="13"
                          height="13"
                          rx="2"
                          ry="2"
                        />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* 2. Middle Row: Overlapping Token Circles & Amounts */}
                <div className="flex items-center gap-[9px]">
                  {/* Overlapping Token Circles (29px each) */}
                  <div className="relative w-[51px] h-[29px] shrink-0">
                    <div className="absolute left-0 top-0 z-0">
                      <TokenIcon
                        symbol={order.sellTokenSymbol}
                        address={order.sellTokenAddress}
                        size={29}
                      />
                    </div>
                    <div className="absolute left-[22px] top-0 z-10 border-2 border-[#154A7E] rounded-full">
                      <TokenIcon
                        symbol={order.buyTokenSymbol}
                        address={order.buyTokenAddress}
                        size={29}
                      />
                    </div>
                  </div>

                  {/* Amounts column */}
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-['Geist'] text-[11px] font-medium text-white leading-tight truncate">
                      {order.sellAmount} {order.sellTokenSymbol}
                    </span>
                    <span className="font-['Geist'] text-[11px] font-medium text-gray-300 leading-tight truncate">
                      {order.buyAmount} {order.buyTokenSymbol}
                    </span>
                  </div>
                </div>

                {/* 3. Footer Row: Target Price & Timestamp for all orders */}
                <div className="flex flex-col gap-1 pt-1 border-t border-white/5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-['Inter'] font-medium text-[9px] text-white leading-tight">
                      1 {order.sellTokenSymbol} ≈ {exchangeRateLabel}{" "}
                      {order.buyTokenSymbol}
                    </span>
                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      {order.createdAt > 0 && (
                        <span className="font-['Inter'] font-medium text-[9px] text-[#38B9FF] leading-tight">
                          {formatOrderTimestamp(order.createdAt)}
                        </span>
                      )}
                      {order.expiry && order.expiry !== "N/A" ? (
                        <span className="font-['Inter'] font-medium text-[9px] text-red-400 leading-tight">
                          {order.expiry}
                        </span>
                      ) : (
                        order.createdAt <= 0 && (
                          <span className="font-['Inter'] font-medium text-[9px] text-[#38B9FF] leading-tight">
                            Active
                          </span>
                        )
                      )}
                    </div>
                  </div>
                  {order.targetPrice && (
                    <span className="font-['Inter'] font-medium text-[9px] text-white leading-tight">
                      Target{" "}
                      {order.targetPriceType === "marketCap"
                        ? "market cap"
                        : "price"}
                      :{" "}
                      {order.targetPriceType === "marketCap"
                        ? formatMarketCap(order.targetPrice)
                        : order.targetPrice}
                      {order.targetTokenSymbol
                        ? ` ${order.targetTokenSymbol}`
                        : ""}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function LimitOrdersTable(props: LimitOrdersTableProps) {
  return (
    <LimitOrdersErrorBoundary onClose={props.onClose}>
      <LimitOrdersTableInternal {...props} />
    </LimitOrdersErrorBoundary>
  );
}
