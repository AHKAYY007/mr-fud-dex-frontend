"use client";

import React, { useState } from "react";
import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import {
  useBackendLimitOrders,
  BackendLimitOrder,
} from "@/web3/hooks/useBackendLimitOrders";
import { useLimitOrderStore, LimitOrder } from "@/store/limitOrderStore";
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
          ? parsed.toExponential(2)
          : parsed.toLocaleString(undefined, { maximumFractionDigits: 6 })
        : formatted;
    } catch {
      return amount;
    }
  }
  const parsed = parseFloat(amount);
  return isNaN(parsed)
    ? amount
    : parsed.toLocaleString(undefined, { maximumFractionDigits: 6 });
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
            <span className="text-xs font-bold text-white">
              Your Limit Orders
            </span>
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
            <p className="text-gray-400 text-[11px] max-w-sm">
              Your wallet provider may be using a temporary session or private
              RPC. You can still create and manage orders once connected to
              standard BSC network.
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

function LimitOrdersTableInternal({ onClose }: LimitOrdersTableProps) {
  const { address, isConnected } = useAccount();
  const [activeTab, setActiveTab] = useState<"open" | "history">("open");
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState<string>("");

  // Backend orders & live cancel
  const {
    orders: backendOrders,
    isLoadingOrders,
    isRefetchingOrders,
    cancelOrder: cancelBackendOrder,
    isCancellingOrder,
    refreshOrders,
  } = useBackendLimitOrders();

  // Local fallback store (select stable state.orders reference to prevent infinite re-render loop)
  const storeOrders = useLimitOrderStore((state) => state.orders);
  const cancelLocalOrder = useLimitOrderStore((state) => state.cancelOrder);
  const updateOrderPrice = useLimitOrderStore(
    (state) => state.updateOrderPrice,
  );

  const localOrders = React.useMemo(() => {
    if (!address) return storeOrders || [];
    const normalized = address.toLowerCase();
    return (storeOrders || []).filter(
      (o) =>
        o.walletAddress === "all" ||
        o.walletAddress.toLowerCase() === normalized,
    );
  }, [storeOrders, address]);

  // Combine backend orders with local orders (avoiding duplicates by orderHash or id)
  const allOrders: Array<LimitOrder & { backendOrderHash?: string }> =
    React.useMemo(() => {
      const safeBackend = Array.isArray(backendOrders) ? backendOrders : [];
      const safeLocal = Array.isArray(localOrders) ? localOrders : [];

      const formattedBackend: Array<
        LimitOrder & { backendOrderHash?: string }
      > = safeBackend.map((bo: BackendLimitOrder, idx: number) => {
        const sellAmountFormatted = formatOrderAmount(bo.makerAmount);
        const buyAmountFormatted = formatOrderAmount(bo.takerAmount);
        const parsedSell =
          parseFloat(sellAmountFormatted.replace(/,/g, "")) || 1;
        const parsedBuy = parseFloat(buyAmountFormatted.replace(/,/g, "")) || 0;
        const targetPrice = (parsedBuy / parsedSell).toFixed(4);

        let expiryStr = "N/A";
        if (bo.expireTime) {
          const num = Number(bo.expireTime);
          const d =
            !isNaN(num) && num > 0 ? new Date(num) : new Date(bo.expireTime);
          if (!isNaN(d.getTime())) {
            expiryStr = d.toLocaleDateString();
          }
        }

        return {
          id: bo.orderHash || bo.id || `be-order-${idx}`,
          backendOrderHash: bo.orderHash,
          walletAddress: bo.maker || address || "",
          orderType: "Limit Sell",
          sellTokenSymbol: bo.makerTokenSymbol || "TOKEN",
          buyTokenSymbol: bo.takerTokenSymbol || "TOKEN",
          sellAmount: sellAmountFormatted,
          buyAmount: buyAmountFormatted,
          targetPrice,
          expiry: expiryStr,
          status:
            bo.status === "open" || bo.status === 1
              ? "open"
              : bo.status === "filled" || bo.status === 2
                ? "filled"
                : "cancelled",
          createdAt: typeof bo.createdAt === "number" ? bo.createdAt : 0,
        };
      });

      const backendHashes = new Set(
        formattedBackend.map((o) => o.backendOrderHash).filter(Boolean),
      );

      const nonDuplicateLocal = safeLocal.filter(
        (lo) => !lo.orderHash || !backendHashes.has(lo.orderHash),
      );

      return [...formattedBackend, ...nonDuplicateLocal];
    }, [backendOrders, localOrders, address]);

  const openOrders = allOrders.filter((o) => o.status === "open");
  const historyOrders = allOrders.filter((o) => o.status !== "open");

  const displayedOrders = activeTab === "open" ? openOrders : historyOrders;

  const handleCancel = async (
    order: LimitOrder & { backendOrderHash?: string },
  ) => {
    if (order.backendOrderHash) {
      try {
        await cancelBackendOrder(order.backendOrderHash);
        toast.success(
          `Cancelled limit order for ${order.sellTokenSymbol}/${order.buyTokenSymbol}`,
        );
      } catch {
        // Error toast is handled in hook
      }
    } else {
      cancelLocalOrder(order.id);
      toast.success(
        `Cancelled limit order for ${order.sellTokenSymbol}/${order.buyTokenSymbol}`,
      );
    }
  };

  const handleStartEdit = (order: LimitOrder) => {
    setEditingOrderId(order.id);
    setEditPrice(order.targetPrice);
  };

  const handleSaveEdit = (orderId: string) => {
    if (!editPrice || parseFloat(editPrice) <= 0) {
      toast.error("Please enter a valid target price");
      return;
    }
    updateOrderPrice(orderId, editPrice);
    setEditingOrderId(null);
    toast.success("Updated limit order target price!");
  };

  return (
    <div className="w-full bg-[#031C32] border border-white/10 rounded-[20px] p-4 flex flex-col gap-3 shadow-xl animate-in fade-in duration-200">
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("open")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
              activeTab === "open"
                ? "bg-[#00C3FE] text-black shadow-md shadow-[#00C3FE]/20"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Open Orders ({openOrders.length})
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
              activeTab === "history"
                ? "bg-[#00C3FE] text-black shadow-md shadow-[#00C3FE]/20"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Order History ({historyOrders.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refreshOrders()}
            disabled={isLoadingOrders || isRefetchingOrders}
            title="Refresh order statuses from blockchain"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors border border-white/10 disabled:opacity-40 flex items-center gap-1 text-xs"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={isRefetchingOrders ? "animate-spin" : ""}
            >
              <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3" />
            </svg>
            <span className="hidden sm:inline text-[11px]">Sync</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-gray-300 hover:text-white transition-colors text-xs"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Orders List / Table */}
      {isLoadingOrders ? (
        <div className="w-full py-8 flex flex-col items-center justify-center text-center gap-1.5">
          <span className="text-gray-400 text-xs animate-pulse">
            Loading orders from backend database...
          </span>
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="w-full py-8 flex flex-col items-center justify-center text-center gap-1.5">
          <span className="text-gray-400 text-xs">
            {activeTab === "open"
              ? "No open limit orders found."
              : "No past limit orders found."}
          </span>
          {!isConnected && (
            <span className="text-[11px] text-gray-500">
              Connect your wallet to see your active orders.
            </span>
          )}
        </div>
      ) : (
        <div className="w-full flex flex-col gap-2 overflow-x-auto">
          {displayedOrders.map((order) => {
            const isEditing = editingOrderId === order.id;

            return (
              <div
                key={order.id}
                className="w-full bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                {/* Order Information */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white flex items-center gap-1">
                      {order.sellTokenSymbol}
                      <span className="text-gray-400 font-normal">→</span>
                      {order.buyTokenSymbol}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase ${
                        order.status === "open"
                          ? "bg-[#00C3FE]/20 text-[#00C3FE] border border-[#00C3FE]/30"
                          : order.status === "filled"
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : "bg-red-500/20 text-red-400 border border-red-500/30"
                      }`}
                    >
                      {order.status}
                    </span>
                    {order.backendOrderHash ? (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium">
                        Backend DB
                      </span>
                    ) : (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-medium">
                        EIP-712 Gasless
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-400">
                    <span>
                      Selling:{" "}
                      <strong className="text-gray-200">
                        {order.sellAmount} {order.sellTokenSymbol}
                      </strong>
                    </span>
                    <span>
                      Est. Receive:{" "}
                      <strong className="text-gray-200">
                        {order.buyAmount} {order.buyTokenSymbol}
                      </strong>
                    </span>
                    <span>
                      Expires:{" "}
                      <strong className="text-gray-300">{order.expiry}</strong>
                    </span>
                  </div>
                </div>

                {/* Target Price & Action Buttons */}
                <div className="flex items-center gap-3 self-end sm:self-center">
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] text-gray-400">
                      Target Price
                    </span>
                    {isEditing ? (
                      <div className="flex items-center gap-1 mt-0.5">
                        <input
                          type="number"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="w-20 h-7 bg-white/10 border border-[#00C3FE] rounded px-1.5 text-xs text-white outline-none text-right"
                        />
                        <button
                          onClick={() => handleSaveEdit(order.id)}
                          className="h-7 px-2 bg-[#00C3FE] text-black font-bold rounded text-[10px] hover:opacity-90"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingOrderId(null)}
                          className="h-7 px-1.5 bg-white/10 text-gray-300 rounded text-[10px] hover:text-white"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <span className="font-semibold text-white">
                        {order.targetPrice} {order.buyTokenSymbol}
                      </span>
                    )}
                  </div>

                  {order.status === "open" && !isEditing && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleStartEdit(order)}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 text-[11px] font-semibold transition-colors border border-white/10"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleCancel(order)}
                        disabled={isCancellingOrder}
                        className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-[11px] font-semibold transition-colors border border-red-500/30 disabled:opacity-50"
                      >
                        {isCancellingOrder ? "Cancelling..." : "Cancel"}
                      </button>
                    </div>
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
