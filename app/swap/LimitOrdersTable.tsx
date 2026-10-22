"use client";

import React from "react";
import Image from "next/image";
import { useAccount } from "wagmi";
import { formatUnits } from "viem";
import {
  useBackendLimitOrders,
  BackendLimitOrder,
} from "@/web3/hooks/useBackendLimitOrders";
import { useLimitOrderStore, LimitOrder } from "@/store/limitOrderStore";
import { toPlainString } from "@/lib/utils";
import {
  BNB as BNBSvg,
  USDC as USDCSvg,
  ETH as ETHSvg,
  USDT as USDTSvg,
  DAI as DAISvg,
  XVS as XVSSvg,
} from "@/components/svgs";
import toast from "react-hot-toast";

interface LimitOrdersTableProps {
  onClose?: () => void;
}

function TokenIcon({ symbol, size = 29 }: { symbol: string; size?: number }) {
  const s = symbol.toUpperCase();
  const style = { width: `${size}px`, height: `${size}px` };

  if (s === "BNB" || s === "WBNB") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <BNBSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "USDC") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <USDCSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "ETH") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <ETHSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "USDT") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <USDTSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "DAI") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <DAISvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "XVS") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <XVSSvg className="w-full h-full rounded-full" />
      </div>
    );
  }
  if (s === "OCICAT") {
    return (
      <div style={style} className="rounded-full overflow-hidden shrink-0">
        <Image
          src="/cat_bg.jpg"
          alt="OCICAT"
          width={size}
          height={size}
          className="w-full h-full object-cover rounded-full"
        />
      </div>
    );
  }

  return (
    <div
      style={style}
      className="rounded-full bg-gradient-to-br from-[#00C3FE] to-[#0077D3] flex items-center justify-center text-white text-[9px] font-bold shrink-0 uppercase shadow-sm"
    >
      {symbol.slice(0, 2)}
    </div>
  );
}

const STABLE_SYMBOLS = new Set(["BNB", "WBNB", "USDT", "USDC", "DAI"]);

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
  const d = new Date(timestamp);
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
            <span className="text-xs font-bold text-white">
              Your Limit orders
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

  // Backend orders & live cancel
  const {
    orders: backendOrders,
    isLoadingOrders,
    cancelOrder: cancelBackendOrder,
    isCancellingOrder,
  } = useBackendLimitOrders();

  // Local fallback store
  const storeOrders = useLimitOrderStore((state) => state.orders);
  const cancelLocalOrder = useLimitOrderStore((state) => state.cancelOrder);

  const localOrders = React.useMemo(() => {
    if (!address) return storeOrders || [];
    const normalized = address.toLowerCase();
    return (storeOrders || []).filter(
      (o) =>
        o.walletAddress === "all" ||
        o.walletAddress.toLowerCase() === normalized,
    );
  }, [storeOrders, address]);

  // Combine backend orders with local orders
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
        const makerSymbol = bo.makerTokenSymbol || "TOKEN";
        const takerSymbol = bo.takerTokenSymbol || "TOKEN";
        const makerIsStable = STABLE_SYMBOLS.has(makerSymbol.toUpperCase());
        const takerIsStable = STABLE_SYMBOLS.has(takerSymbol.toUpperCase());
        const orderType =
          makerIsStable && !takerIsStable ? "Limit Buy" : "Limit Sell";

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
          txHash: bo.orderHash,
          orderHash: bo.orderHash,
          walletAddress: bo.maker || address || "",
          orderType,
          sellTokenSymbol: makerSymbol,
          buyTokenSymbol: takerSymbol,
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

      return [...formattedBackend, ...nonDuplicateLocal].sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
      );
    }, [backendOrders, localOrders, address]);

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

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Order hash copied to clipboard!");
  };

  return (
    <div className="w-full flex flex-col gap-2.5 animate-in fade-in duration-200">
      {/* 1. Header: Matching uploaded_media_1792250826042.png */}
      <div className="w-full flex items-center justify-between py-1">
        <span className="font-['Geist'] text-white text-base md:text-lg font-medium">
          Your Limit orders
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[#38B9FF] hover:text-white transition-colors cursor-pointer p-1"
          title={onClose ? "Close limit orders" : "Toggle limit orders"}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 9L12 15L18 9" />
          </svg>
        </button>
      </div>

      {/* Subheader History */}
      <span className="font-['Inter'] font-medium text-xs text-white">
        History
      </span>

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
            const priceColor =
              order.orderType === "Limit Buy"
                ? "text-[#67C94D]"
                : "text-[#FA3C39]";

            return (
              <div
                key={order.id}
                className="w-full bg-[#154A7E] rounded-[11px] p-[14px_13px] flex flex-col gap-2 shadow-md hover:bg-[#1a558f] transition-all"
              >
                {/* 1. Top Header Row: Status Badge & Actions (Copy & Share/Link) */}
                <div className="w-full flex items-center justify-between">
                  {/* Status Pill matching Figma: Frame 1000003213 */}
                  <div className="flex items-center gap-1.5">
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
                    ) : (
                      <div className="border border-red-500/50 rounded-[90px] px-2 py-0.5 flex items-center gap-1">
                        <span className="w-1 h-1 rounded-full bg-red-400" />
                        <span className="font-['Geist'] text-[9px] text-red-400 font-normal leading-none">
                          Cancelled
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions: Copy & Share Buttons (Frame 1000003258 in Figma) */}
                  <div className="flex items-center gap-1">
                    {order.status === "open" && (
                      <button
                        type="button"
                        onClick={() => handleCancel(order)}
                        disabled={isCancellingOrder}
                        title="Cancel Limit Order"
                        className="px-1.5 py-0.5 rounded bg-red-500/20 hover:bg-red-500/30 text-red-300 text-[9px] font-medium transition-colors border border-red-500/30 mr-0.5 cursor-pointer disabled:opacity-50"
                      >
                        {isCancellingOrder ? "..." : "Cancel"}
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

                {/* 2. Middle Row: Overlapping Token Circles & Amounts (Frame 1000003257 in Figma) */}
                <div className="flex items-center gap-[9px]">
                  {/* Overlapping Token Circles (29px each) */}
                  <div className="relative w-[51px] h-[29px] shrink-0">
                    <div className="absolute left-0 top-0 z-0">
                      <TokenIcon symbol={order.sellTokenSymbol} size={29} />
                    </div>
                    <div className="absolute left-[22px] top-0 z-10 border-2 border-[#154A7E] rounded-full">
                      <TokenIcon symbol={order.buyTokenSymbol} size={29} />
                    </div>
                  </div>

                  {/* Amounts column: Frame 1000003256 in Figma */}
                  <div className="flex flex-col gap-0.5">
                    <span className="font-['Geist'] text-[11px] font-normal text-white leading-tight">
                      {order.sellAmount} {order.sellTokenSymbol}
                    </span>
                    <span className="font-['Geist'] text-[11px] font-normal text-white leading-tight">
                      {order.buyAmount} {order.buyTokenSymbol}
                    </span>
                  </div>
                </div>

                {/* 3. Footer Row: Only for filled / non-open orders (Frame 1000003260 in Figma) */}
                {order.status !== "open" && (
                  <div className="flex flex-col gap-[5px] pt-0.5">
                    <span
                      className={`font-['Inter'] font-medium text-[9px] ${priceColor} leading-tight`}
                    >
                      1 {order.sellTokenSymbol} ≈ {order.targetPrice}{" "}
                      {order.buyTokenSymbol}
                    </span>
                    <span className="font-['Inter'] font-medium text-[9px] text-[#38B9FF] leading-tight">
                      {order.createdAt > 0
                        ? formatOrderTimestamp(order.createdAt)
                        : order.expiry || "Active"}
                    </span>
                  </div>
                )}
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
