"use client";

import React, { useState, useMemo, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAccount } from "wagmi";
import { useRouter } from "next/navigation";
import { useBNBPriceContext } from "@/web3/hooks/BNBPriceContext";
import { formatWalletAddress, copyToClipboard } from "@/lib/utils";
import {
  BNB as BNBSvg,
  USDC as USDCSvg,
  ETH as ETHSvg,
  Eye as EyeSvg,
} from "@/components/svgs";
import { useRouteTokenSelector } from "@/web3/hooks/useRouteTokenSelector";
import TokenSelectorModal, {
  TokenItem,
  TOKEN_LIST,
} from "./TokenSelectorModal";
import SlippageSettingsModal from "./SlippageSettingsModal";
import SwapPriceChart from "./SwapPriceChart";
import LimitOrdersTable from "./LimitOrdersTable";
import TokenWarningModal from "./TokenWarningModal";
import { useLimitOrderStore } from "@/store/limitOrderStore";
import toast from "react-hot-toast";

// Imported image variable as per requirement
import bitcoinHeroImg from "@/assets/bitcoin-image.png";

import { useSwapQuote } from "@/web3/hooks/useSwapQuote";
import { useTokenAllowance } from "@/web3/hooks/useTokenAllowance";
import { useNetworkManager } from "@/web3/hooks/useNetworkManager";
import TransactionLifecycleModal, {
  TxLifecycleStatus,
} from "@/components/feedback/TransactionLifecycleModal";
import { useBalance } from "wagmi";

function SwapContent() {
  const { isConnected, address } = useAccount();
  const { price: bnbPriceUSD } = useBNBPriceContext();
  const router = useRouter();

  // Rule 2: Supported Network Manager (BSC 56)
  const { isCorrectNetwork, isSwitching, switchToBsc } = useNetworkManager();

  // Rule 7: Native BNB Gas Balance Validation
  const { data: bnbGasBalanceData } = useBalance({
    address: isConnected ? address : undefined,
    chainId: 56,
  });

  const bnbGasBalance = bnbGasBalanceData
    ? parseFloat(bnbGasBalanceData.formatted)
    : 0;
  const isInsufficientGas =
    isConnected && isCorrectNetwork && bnbGasBalance < 0.0003;

  const { sellToken, buyToken, setSellToken, setBuyToken, reverseTokens } =
    useRouteTokenSelector(TOKEN_LIST[0], TOKEN_LIST[1]);

  const [activeTab, setActiveTab] = useState<"swap" | "limit" | "chart">(
    "swap",
  );
  const [activeView, setActiveView] = useState<"chart" | "history" | null>(
    null,
  );
  const [sellAmount, setSellAmount] = useState<string>("");
  const [limitPrice, setLimitPrice] = useState<string>("");
  const [isSwapping, setIsSwapping] = useState<boolean>(false);

  // Slippage & Transaction Settings State
  const [slippage, setSlippage] = useState<number>(0.5);
  const [deadlineMinutes, setDeadlineMinutes] = useState<number>(20);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isHighImpactAcknowledged, setIsHighImpactAcknowledged] =
    useState<boolean>(false);

  // Transaction Lifecycle Modal State
  const [txModalStatus, setTxModalStatus] = useState<TxLifecycleStatus>("idle");
  const [txHash, setTxHash] = useState<string | undefined>(undefined);
  const [txErrorMessage, setTxErrorMessage] = useState<string | undefined>(
    undefined,
  );

  // Balance and Allowance Check
  const {
    userBalance,
    isInsufficientBalance,
    needsApproval,
    isApproving,
    approveToken,
    refetchBalances,
  } = useTokenAllowance(sellToken, sellAmount);

  // Live on-chain routing & quotes with dynamic slippage
  const {
    estimatedReceive: liveEstimatedReceive,
    priceImpact,
    exchangeRate: liveExchangeRate,
    minimumReceived,
    routePath,
    routeType,
    isLoading: isQuoteLoading,
    error: quoteError,
  } = useSwapQuote(sellToken, buyToken, sellAmount, slippage);

  // Limit specific options
  const [addSL, setAddSL] = useState<boolean>(false);
  const [addTP, setAddTP] = useState<boolean>(false);
  const [stopLossPrice, setStopLossPrice] = useState<string>("");
  const [takeProfitPrice, setTakeProfitPrice] = useState<string>("");
  const [expiry, setExpiry] = useState<string>("7 days");
  const [isExpiryDropdownOpen, setIsExpiryDropdownOpen] =
    useState<boolean>(false);
  const [isLimitSummaryOpen, setIsLimitSummaryOpen] = useState<boolean>(false);
  const [isYourLimitOrdersOpen, setIsYourLimitOrdersOpen] =
    useState<boolean>(false);

  // Token Selector Modal State
  const [modalMode, setModalMode] = useState<"sell" | "buy" | null>(null);

  const effectiveBnbPrice = bnbPriceUSD && bnbPriceUSD > 0 ? bnbPriceUSD : 550;

  // Rate calculation (fallback to USD ratio if quote is not loaded yet)
  const exchangeRate = useMemo(() => {
    if (liveExchangeRate > 0) return liveExchangeRate;
    const sellPrice =
      sellToken.symbol === "BNB" ? effectiveBnbPrice : sellToken.priceUSD;
    const buyPrice =
      buyToken.symbol === "BNB" ? effectiveBnbPrice : buyToken.priceUSD;
    return buyPrice > 0 ? sellPrice / buyPrice : 0;
  }, [liveExchangeRate, sellToken, buyToken, effectiveBnbPrice]);

  // Estimated Receive Amount (Uses live quote for swap, limit multiplier for limit)
  const estimatedReceive = useMemo(() => {
    const parsed = parseFloat(sellAmount);
    if (isNaN(parsed) || parsed <= 0) return "";
    if (activeTab === "limit" && limitPrice && parseFloat(limitPrice) > 0) {
      return (parsed * parseFloat(limitPrice)).toFixed(4);
    }
    return liveEstimatedReceive || (parsed * exchangeRate).toFixed(4);
  }, [sellAmount, activeTab, limitPrice, liveEstimatedReceive, exchangeRate]);

  // Value in USD
  const sellValueUSD = useMemo(() => {
    const parsed = parseFloat(sellAmount);
    if (isNaN(parsed) || parsed <= 0) return "0.00";
    const sellPrice =
      sellToken.symbol === "BNB" ? effectiveBnbPrice : sellToken.priceUSD;
    return (parsed * sellPrice).toFixed(2);
  }, [sellAmount, sellToken, effectiveBnbPrice]);

  const buyValueUSD = useMemo(() => {
    const parsed = parseFloat(estimatedReceive);
    if (isNaN(parsed) || parsed <= 0) return "0.00";
    const buyPrice =
      buyToken.symbol === "BNB" ? effectiveBnbPrice : buyToken.priceUSD;
    return (parsed * buyPrice).toFixed(2);
  }, [estimatedReceive, buyToken, effectiveBnbPrice]);

  const limitPriceUSD = useMemo(() => {
    const parsed = parseFloat(limitPrice);
    if (isNaN(parsed) || parsed <= 0) return "0.00";
    return parsed.toFixed(2);
  }, [limitPrice]);

  // Flip sell and buy tokens
  const handleReverseTokens = () => {
    reverseTokens();
    if (estimatedReceive) {
      setSellAmount(estimatedReceive);
    }
  };

  // Token Warning Modal State (Unverified / Low Liquidity)
  const [warningToken, setWarningToken] = useState<TokenItem | null>(null);
  const [warningMode, setWarningMode] = useState<"sell" | "buy">("sell");
  const [warningReason, setWarningReason] = useState<
    "unverified" | "low_liquidity" | "both"
  >("unverified");

  const handleTokenSelect = (token: TokenItem) => {
    // Check if token is custom / unverified or low liquidity
    const isUnverified =
      token.isCustom ||
      !TOKEN_LIST.some(
        (t) => t.address.toLowerCase() === token.address.toLowerCase(),
      );
    const isLowLiquidity =
      token.priceUSD === 0 ||
      (token.symbol !== "BNB" &&
        token.symbol !== "USDT" &&
        token.symbol !== "USDC" &&
        !token.curveAddress &&
        !token.priceUSD);

    if (isUnverified || isLowLiquidity) {
      setWarningToken(token);
      setWarningMode(modalMode === "buy" ? "buy" : "sell");
      setWarningReason(
        isUnverified && isLowLiquidity
          ? "both"
          : isUnverified
            ? "unverified"
            : "low_liquidity",
      );
      setModalMode(null);
      return;
    }

    if (modalMode === "sell") {
      setSellToken(token);
    } else if (modalMode === "buy") {
      setBuyToken(token);
    }
    setModalMode(null);
  };

  const handleConfirmWarningToken = (token: TokenItem) => {
    if (warningMode === "sell") {
      setSellToken(token);
    } else {
      setBuyToken(token);
    }
    setWarningToken(null);
  };

  const handleAction = () => {
    if (!isConnected) {
      router.push("/connect");
      return;
    }

    if (!sellAmount || parseFloat(sellAmount) <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    if (isInsufficientBalance) {
      toast.error(`Insufficient ${sellToken.symbol} balance`);
      return;
    }

    setIsSwapping(true);
    setTxModalStatus("awaiting_wallet");

    // Simulate wallet popup & submission
    setTimeout(() => {
      setTxModalStatus("pending");
      const fakeHash =
        "0x" +
        Array.from({ length: 64 }, () =>
          Math.floor(Math.random() * 16).toString(16),
        ).join("");
      setTxHash(fakeHash);

      setTimeout(() => {
        setIsSwapping(false);
        setTxModalStatus("confirmed");
        refetchBalances();

        if (activeTab === "limit") {
          useLimitOrderStore.getState().addOrder({
            walletAddress: address || "all",
            orderType: "Limit Sell",
            sellTokenSymbol: sellToken.symbol,
            buyTokenSymbol: buyToken.symbol,
            sellAmount: sellAmount,
            buyAmount:
              estimatedReceive ||
              (parseFloat(sellAmount) * parseFloat(limitPrice || "1")).toFixed(
                4,
              ),
            targetPrice: limitPrice || exchangeRate.toFixed(2),
            stopLossPrice: addSL ? stopLossPrice : undefined,
            takeProfitPrice: addTP ? takeProfitPrice : undefined,
            expiry: expiry,
            txHash: fakeHash,
          });
        }

        toast.success(
          activeTab === "limit"
            ? `Limit order created: Sell ${sellAmount} ${sellToken.symbol} at ${limitPrice || exchangeRate.toFixed(2)} ${buyToken.symbol}`
            : `Swapped ${sellAmount} ${sellToken.symbol} for ${estimatedReceive} ${buyToken.symbol}!`,
        );
        setSellAmount("");
        setLimitPrice("");
      }, 2500);
    }, 1500);
  };

  // Percentage adjust helper for limit order target price
  const handleApplyPercentage = (pct: number) => {
    const baseRate = exchangeRate > 0 ? exchangeRate : 550;
    const adjusted = baseRate * (1 + pct / 100);
    setLimitPrice(adjusted.toFixed(2));
  };

  // Ticker items
  const tickerItems = [
    { symbol: "USDC", price: "$450", change: "+8.9%", Icon: USDCSvg },
    { symbol: "USDC", price: "$450", change: "+8.9%", Icon: USDCSvg },
    { symbol: "USDC", price: "$450", change: "+8.9%", Icon: USDCSvg },
    { symbol: "USDC", price: "$450", change: "+8.9%", Icon: USDCSvg },
    { symbol: "USDC", price: "$450", change: "+8.9%", Icon: USDCSvg },
    { symbol: "USDC", price: "$450", change: "+8.9%", Icon: USDCSvg },
    {
      symbol: "BNB",
      price: `$${Math.round(effectiveBnbPrice)}`,
      change: "+8.9%",
      Icon: BNBSvg,
    },
    { symbol: "ETH", price: "$450", change: "+8.9%", Icon: ETHSvg },
  ];

  return (
    <div className="w-full min-h-screen bg-[#0077D3] text-white flex flex-col items-center select-none pb-24 overflow-x-hidden">
      {/* 1. Market Ticker Row */}
      <div className="w-full border-y border-[#38B9FF] py-2 flex justify-center overflow-x-auto scrollbar-none px-4 mt-2">
        <div className="flex items-center gap-[18px] bg-[#1D5C96] px-7 py-2.5 rounded-[90px] min-w-max max-w-[1206px]">
          {tickerItems.map((item, idx) => (
            <div key={idx} className="flex items-center gap-[42px]">
              <div className="flex items-center gap-1.5">
                <div className="w-[21px] h-[21px] rounded-full overflow-hidden flex items-center justify-center shrink-0">
                  <item.Icon className="w-[21px] h-[21px] rounded-full" />
                </div>
                <span className="text-xs font-semibold text-white leading-4">
                  {item.symbol}
                </span>
                <span className="text-xs font-normal text-white leading-4">
                  {item.price}
                </span>
                <span className="text-xs font-normal text-[#67C94D] leading-4">
                  {item.change}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Hero Promotional Banners (Desktop only / Hidden on mobile) */}
      <div className="hidden lg:grid w-full max-w-[1268px] px-4 mt-6 grid-cols-2 gap-5 justify-items-center">
        {[1, 2].map((bannerIdx) => (
          <div
            key={bannerIdx}
            className="relative w-full max-w-[624px] h-[170px] bg-black border-[3px] border-[#2582C9] rounded-[15px] overflow-hidden flex items-center justify-between px-7 shadow-xl"
          >
            {/* Perspective Grid Background */}
            <div className="absolute inset-0 pointer-events-none opacity-30 bg-[linear-gradient(to_right,rgba(142,197,255,0.13)_1px,transparent_1px),linear-gradient(to_bottom,rgba(142,197,255,0.13)_1px,transparent_1px)] bg-[size:21px_21px]" />
            {/* Glow Orbs */}
            <div className="absolute -left-12 -top-12 w-48 h-48 rounded-full bg-[#0575FF] blur-[50px] opacity-40 pointer-events-none" />
            <div className="absolute right-0 top-0 w-52 h-52 rounded-full bg-[#0575FF] blur-[45px] opacity-50 pointer-events-none" />

            {/* Left Content */}
            <div className="relative z-10 flex flex-col items-start gap-2 max-w-[280px]">
              <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
                Trade, Swap, and Predict — All Onchain
              </h2>
              <p className="text-[10px] text-white/90 leading-tight">
                One platform for assets, swaps, and prediction markets. Fast,
                secure, and built for control.
              </p>
              <Link
                href="/campaigns"
                className="mt-1 px-5 py-1.5 bg-white text-[#121212] text-[10px] font-bold rounded-[19px] hover:bg-white/90 active:scale-95 transition-all shadow-md"
              >
                Predict Now
              </Link>
            </div>

            {/* Right Bitcoin Coin Graphic scaled up to 1.2 */}
            <div className="relative z-10 w-[170px] h-[170px] flex items-center justify-center shrink-0 -mr-1">
              <Image
                src={bitcoinHeroImg}
                alt="Bitcoin Mascot"
                width={220}
                height={220}
                priority
                className="w-full h-full object-contain scale-[1.2] drop-shadow-[0_0_20px_rgba(243,186,47,0.4)]"
              />
            </div>
          </div>
        ))}
      </div>

      {/* 3. Main Swap Section (433px Figma Spec Container) */}
      <div className="w-full max-w-[433px] px-2 sm:px-0 flex flex-col items-center gap-3 mt-6">
        {/* Swap Card Container */}
        <div className="w-full rounded-[20px] bg-[#154A7E] border border-[#424656]/10 shadow-[0px_25px_40.9px_-12px_rgba(0,0,0,0.16)] backdrop-blur-[20px] p-[17px] flex flex-col gap-4">
          {/* Header Tab Bar */}
          <div className="w-full flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setActiveTab("swap")}
                className={`px-3.5 py-1 rounded-[101px] text-[10px] font-medium leading-4 transition-colors ${
                  activeTab === "swap"
                    ? "bg-[#1370C2] text-[#00C3FE]"
                    : "text-[#A2DAEC] hover:text-white"
                }`}
              >
                Swap
              </button>
              <button
                onClick={() => setActiveTab("limit")}
                className={`px-3.5 py-1 rounded-[101px] text-[10px] font-medium leading-4 transition-colors ${
                  activeTab === "limit"
                    ? "bg-[#1370C2] text-[#00C3FE]"
                    : "text-[#A2DAEC] hover:text-white"
                }`}
              >
                Limit
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] font-medium bg-gradient-to-r from-[#F7E436] to-[#05E02B] bg-clip-text text-transparent">
                Limit V1
              </span>
              <button
                onClick={() => setIsSettingsOpen(true)}
                title="Transaction Settings"
                className="flex items-center gap-1 px-2 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white transition-all text-[10px]"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <span>{slippage}%</span>
              </button>
            </div>
          </div>

          {/* Swap Inputs Wrapper */}
          <div className="w-full relative flex flex-col gap-2.5">
            {/* "You Pay" (Sell) Section with Insufficient Balance Error Styling */}
            <div
              className={`w-full bg-[#031C32] rounded-[20px] p-4 flex flex-col gap-2 transition-all border ${
                isInsufficientBalance
                  ? "border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.15)]"
                  : "border-transparent"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold text-[#FA3C39] tracking-[1.2px] uppercase leading-4">
                  SELL
                </span>
                {isInsufficientBalance && (
                  <span className="text-[10px] text-red-400 font-semibold animate-pulse">
                    Insufficient Balance
                  </span>
                )}
              </div>

              <div className="w-full flex items-center justify-between gap-4">
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={sellAmount}
                  onChange={(e) => setSellAmount(e.target.value)}
                  className="w-full bg-transparent text-[30px] font-light text-white placeholder-[rgba(195,197,217,0.3)] outline-none leading-[39px]"
                />

                <button
                  onClick={() => setModalMode("sell")}
                  className="flex items-center gap-1.5 bg-[#174975] border border-[rgba(66,70,86,0.1)] rounded-full px-2.5 py-1.5 min-w-max shadow-sm hover:opacity-90 active:scale-95 transition-all"
                >
                  <div className="w-[19px] h-[19px] rounded-full overflow-hidden flex items-center justify-center shrink-0 bg-white/10">
                    {sellToken.SvgIcon ? (
                      <sellToken.SvgIcon className="w-[19px] h-[19px] rounded-full" />
                    ) : sellToken.image ? (
                      <Image
                        src={sellToken.image}
                        alt={sellToken.symbol}
                        width={19}
                        height={19}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <span className="text-[9px] font-bold text-white uppercase">
                        {sellToken.symbol.slice(0, 2)}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-medium text-[#DFE2F2] leading-6">
                    {sellToken.symbol}
                  </span>
                  <svg
                    width="10"
                    height="6"
                    viewBox="0 0 10 6"
                    fill="none"
                    className="text-[#C3C5D9]"
                  >
                    <path
                      d="M1 1L5 5L9 1"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>

              <div className="w-full flex items-center justify-between pt-1">
                <span className="text-sm font-normal text-[rgba(195,197,217,0.6)] leading-5">
                  ${sellValueUSD}
                </span>

                {/* Connected Wallet Balance & Quick Percentage Selectors */}
                {isConnected && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-[11px] text-gray-400">
                      Bal:{" "}
                      <span className="text-white font-medium">
                        {parseFloat(userBalance) > 0
                          ? parseFloat(userBalance).toFixed(4)
                          : "0.00"}
                      </span>
                    </span>

                    <div className="flex items-center gap-1 ml-1">
                      {[25, 50, 75].map((pct) => (
                        <button
                          key={pct}
                          onClick={() => {
                            const val = (
                              parseFloat(userBalance) *
                              (pct / 100)
                            ).toFixed(4);
                            setSellAmount(parseFloat(val) > 0 ? val : "");
                          }}
                          className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[10px] font-semibold text-gray-300 hover:text-white transition-colors"
                        >
                          {pct}%
                        </button>
                      ))}
                      <button
                        onClick={() => setSellAmount(userBalance)}
                        className="px-1.5 py-0.5 rounded bg-[#00C3FE]/20 hover:bg-[#00C3FE]/30 text-[10px] font-bold text-[#00C3FE] transition-colors"
                      >
                        MAX
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Middle Direction Reverse Button */}
            <div className="absolute left-1/2 top-[132px] -translate-x-1/2 -translate-y-1/2 z-10">
              <button
                onClick={handleReverseTokens}
                className="w-12 h-12 rounded-full bg-[#174975] border-4 border-[#0A0E19] flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)] hover:scale-105 active:scale-95 transition-transform"
              >
                <svg width="16" height="20" viewBox="0 0 16 20" fill="none">
                  <path
                    d="M5 15V4M5 4L2 7M5 4L8 7M11 5V16M11 16L8 13M11 16L14 13"
                    stroke="#B5C4FF"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>

            {/* "You Receive" (Buy) Section */}
            <div className="w-full bg-[#031C32] rounded-[20px] p-4 flex flex-col gap-2">
              <span className="text-[9px] font-bold text-[#67C94D] tracking-[1.2px] uppercase leading-4">
                BUY
              </span>

              <div className="w-full flex items-center justify-between gap-4">
                <input
                  type="text"
                  readOnly
                  placeholder="0.00"
                  value={estimatedReceive}
                  className="w-full bg-transparent text-[30px] font-light text-white placeholder-[rgba(195,197,217,0.3)] outline-none leading-[39px]"
                />

                <button
                  onClick={() => setModalMode("buy")}
                  className="flex items-center gap-1.5 bg-[#174975] border border-[rgba(66,70,86,0.1)] rounded-full px-2.5 py-1.5 min-w-max shadow-sm hover:opacity-90 active:scale-95 transition-all"
                >
                  <div className="w-[19px] h-[19px] rounded-full overflow-hidden flex items-center justify-center shrink-0 bg-white/10">
                    {buyToken.SvgIcon ? (
                      <buyToken.SvgIcon className="w-[19px] h-[19px] rounded-full" />
                    ) : buyToken.image ? (
                      <Image
                        src={buyToken.image}
                        alt={buyToken.symbol}
                        width={19}
                        height={19}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <span className="text-[9px] font-bold text-white uppercase">
                        {buyToken.symbol.slice(0, 2)}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-medium text-[#DFE2F2] leading-6">
                    {buyToken.symbol}
                  </span>
                  <svg
                    width="10"
                    height="6"
                    viewBox="0 0 10 6"
                    fill="none"
                    className="text-[#C3C5D9]"
                  >
                    <path
                      d="M1 1L5 5L9 1"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>

              <span className="text-sm font-normal text-[rgba(195,197,217,0.6)] leading-5">
                ${buyValueUSD}
              </span>
            </div>

            {/* Limit Order Specific Controls */}
            {activeTab === "limit" && (
              <div className="w-full flex flex-col gap-3 pt-1 animate-in fade-in duration-200">
                <div className="w-full bg-[#031C32] rounded-[20px] p-4 flex flex-col gap-2">
                  <div className="w-full flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span className="text-[9px] font-bold text-[#A2DAEC] uppercase tracking-wider">
                        SELL HIGHER
                      </span>
                      <div className="w-2.5 h-2.5 rounded-full bg-[#2775CA] flex items-center justify-center text-[7px] text-white">
                        $
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="text-[9px] font-bold text-[#A2DAEC] uppercase">
                        SLIPPAGE : AUTO
                      </span>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="text-[#A2DAEC]"
                      >
                        <path
                          d="M4 21V14M4 10V3M12 21V12M12 8V3M20 21V16M20 12V3M1 14H7M9 8H15M17 16H23"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </div>

                  <div className="w-full flex items-center justify-between gap-4">
                    <input
                      type="number"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={limitPrice}
                      onChange={(e) => setLimitPrice(e.target.value)}
                      className="w-full bg-transparent text-[30px] font-light text-white placeholder-[rgba(195,197,217,0.3)] outline-none leading-[39px]"
                    />

                    <button
                      onClick={() => setLimitPrice(exchangeRate.toFixed(2))}
                      className="flex items-center gap-1 bg-[#174975] border border-[rgba(66,70,86,0.1)] rounded-full px-2.5 py-1 min-w-max shadow-sm hover:opacity-90 active:scale-95 transition-all"
                    >
                      <span className="text-xs font-medium text-[#DFE2F2]">
                        Price
                      </span>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="text-[#C3C5D9]"
                      >
                        <path
                          d="M7 16L3 12M3 12L7 8M3 12H21M17 8L21 12M21 12L17 16"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>

                  <div className="w-full flex items-center justify-between">
                    <span className="text-sm font-normal text-[rgba(195,197,217,0.6)]">
                      ${limitPriceUSD}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleApplyPercentage(50)}
                        className="h-6 px-2.5 bg-[#174975] rounded-[5px] text-xs font-medium text-[#DFE2F2] hover:opacity-90 active:scale-95 transition-all"
                      >
                        +50%
                      </button>
                      <button
                        onClick={() => handleApplyPercentage(20)}
                        className="h-6 px-2.5 bg-[#174975] rounded-[5px] text-xs font-medium text-[#DFE2F2] hover:opacity-90 active:scale-95 transition-all"
                      >
                        +20%
                      </button>
                      <button
                        onClick={() => handleApplyPercentage(10)}
                        className="h-6 px-2 bg-[#174975] rounded-[5px] text-xs font-medium text-white hover:opacity-90 active:scale-95 transition-all"
                      >
                        +10%
                      </button>
                    </div>
                  </div>
                </div>

                {/* Add SL & Add TP Toggles */}
                <div className="flex flex-col gap-2 px-1">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={addSL}
                        onChange={(e) => setAddSL(e.target.checked)}
                        className="hidden"
                      />
                      <div
                        className={`w-[15px] h-[15px] border rounded-[2px] flex items-center justify-center ${addSL ? "bg-[#00C3FE] border-[#00C3FE]" : "border-[#2E6C85]"}`}
                      >
                        {addSL && (
                          <svg
                            width="10"
                            height="10"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="white"
                            strokeWidth="3"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </div>
                      <span className="text-[9px] font-bold text-white uppercase">
                        ADD SL (Stop Loss)
                      </span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={addTP}
                        onChange={(e) => setAddTP(e.target.checked)}
                        className="hidden"
                      />
                      <div
                        className={`w-[15px] h-[15px] border rounded-[2px] flex items-center justify-center ${addTP ? "bg-[#00C3FE] border-[#00C3FE]" : "border-[#2E6C85]"}`}
                      >
                        {addTP && (
                          <svg
                            width="10"
                            height="10"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="white"
                            strokeWidth="3"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </div>
                      <span className="text-[9px] font-bold text-white uppercase">
                        ADD TP (Take Profit)
                      </span>
                    </label>
                  </div>

                  {/* Expandable SL Input */}
                  {addSL && (
                    <div className="flex items-center justify-between bg-[#02183C] border border-white/10 rounded-xl px-3 py-2 animate-in fade-in duration-150">
                      <span className="text-xs text-red-400 font-semibold">
                        Stop Loss Price:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          placeholder="0.00"
                          value={stopLossPrice}
                          onChange={(e) => setStopLossPrice(e.target.value)}
                          className="w-24 bg-transparent text-right text-xs text-white placeholder-gray-500 outline-none"
                        />
                        <span className="text-[10px] text-gray-400">
                          {buyToken.symbol}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Expandable TP Input */}
                  {addTP && (
                    <div className="flex items-center justify-between bg-[#02183C] border border-white/10 rounded-xl px-3 py-2 animate-in fade-in duration-150">
                      <span className="text-xs text-[#00C950] font-semibold">
                        Take Profit Price:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          placeholder="0.00"
                          value={takeProfitPrice}
                          onChange={(e) => setTakeProfitPrice(e.target.value)}
                          className="w-24 bg-transparent text-right text-xs text-white placeholder-gray-500 outline-none"
                        />
                        <span className="text-[10px] text-gray-400">
                          {buyToken.symbol}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Expiry Selector */}
                <div className="w-full flex items-center justify-between px-1 relative">
                  <span className="text-sm font-medium text-white">Expiry</span>

                  <div className="relative">
                    <button
                      onClick={() =>
                        setIsExpiryDropdownOpen(!isExpiryDropdownOpen)
                      }
                      className="h-7 bg-[#0077D3] border border-[#2582C9] rounded-[8px] px-3 flex items-center gap-1 text-[10px] text-white hover:opacity-90"
                    >
                      <span>{expiry}</span>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="text-[#38B9FF]"
                      >
                        <path
                          d="M6 9L12 15L18 9"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>

                    {isExpiryDropdownOpen && (
                      <div className="absolute right-0 top-8 z-30 w-24 bg-[#154A7E] border border-[#38B9FF] rounded-[8px] shadow-xl py-1 flex flex-col overflow-hidden">
                        {["1 day", "7 days", "14 days", "30 days"].map(
                          (opt) => (
                            <button
                              key={opt}
                              onClick={() => {
                                setExpiry(opt);
                                setIsExpiryDropdownOpen(false);
                              }}
                              className={`px-3 py-1.5 text-[11px] text-left hover:bg-white/10 ${expiry === opt ? "text-[#00C3FE] font-bold" : "text-white"}`}
                            >
                              {opt}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Insufficient Liquidity Alert Box */}
          {quoteError && sellAmount && parseFloat(sellAmount) > 0 && (
            <div className="w-full rounded-xl p-3 text-xs flex flex-col gap-1.5 bg-red-500/15 border border-red-500/30 text-red-300">
              <div className="flex items-center gap-2 font-semibold">
                <span>⚠️ Insufficient Liquidity</span>
              </div>
              <p className="text-[11px] opacity-90 leading-tight">
                No active liquidity route found for {sellToken.symbol}/
                {buyToken.symbol}. Try reducing the swap amount or selecting a
                different pair.
              </p>
            </div>
          )}

          {/* High / Extreme Price Impact Alert Box */}
          {priceImpact > 5 && sellAmount && (
            <div
              className={`w-full rounded-xl p-3 text-xs flex flex-col gap-2 border ${
                priceImpact > 15
                  ? "bg-red-500/15 border-red-500/30 text-red-300"
                  : "bg-amber-500/15 border-amber-500/30 text-amber-300"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <span>
                  ⚠️{" "}
                  {priceImpact > 15
                    ? "Extreme Price Impact Warning"
                    : "High Price Impact Warning"}
                </span>
                <span className="ml-auto font-bold">
                  {priceImpact.toFixed(2)}%
                </span>
              </div>
              <p className="text-[11px] opacity-90 leading-tight">
                {priceImpact > 15
                  ? "Trading this pair will cause severe slippage and loss of value. Please confirm to proceed."
                  : "A large price impact may result in receiving significantly fewer tokens than expected."}
              </p>

              {priceImpact > 15 && (
                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none text-[11px] text-white">
                  <input
                    type="checkbox"
                    checked={isHighImpactAcknowledged}
                    onChange={(e) =>
                      setIsHighImpactAcknowledged(e.target.checked)
                    }
                    className="rounded border-red-400 text-red-500 focus:ring-0"
                  />
                  <span>
                    I understand the extreme price impact and wish to proceed
                  </span>
                </label>
              )}
            </div>
          )}

          {/* All 7 Validation Rules mapped directly to CTA Button */}
          {!isConnected ? (
            /* Rule 1: Wallet connected */
            <button
              onClick={handleAction}
              className="w-full h-[45px] rounded-[29px] bg-white text-[#00C3FE] font-medium text-lg flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] hover:opacity-90 active:scale-[0.98] transition-all"
            >
              Connect Wallet
            </button>
          ) : !isCorrectNetwork ? (
            /* Rule 2: Supported network */
            <button
              onClick={switchToBsc}
              disabled={isSwitching}
              className="w-full h-[45px] rounded-[29px] bg-amber-500 hover:bg-amber-600 text-black font-semibold text-base flex items-center justify-center shadow-lg transition-all"
            >
              {isSwitching
                ? "Switching Network..."
                : "Switch to BNB Smart Chain"}
            </button>
          ) : sellToken.address.toLowerCase() ===
            buyToken.address.toLowerCase() ? (
            /* Rule 3: Different sell and buy tokens */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-white/20 text-gray-400 font-medium text-base flex items-center justify-center cursor-not-allowed"
            >
              Select Different Tokens
            </button>
          ) : !sellAmount || parseFloat(sellAmount) <= 0 ? (
            /* Rule 4: Amount > 0 */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-white/20 text-gray-400 font-medium text-base flex items-center justify-center cursor-not-allowed"
            >
              Enter an Amount
            </button>
          ) : isInsufficientBalance ? (
            /* Rule 5: Balance sufficient */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-white/20 text-gray-400 font-medium text-base flex items-center justify-center cursor-not-allowed"
            >
              Insufficient {sellToken.symbol} Balance
            </button>
          ) : needsApproval ? (
            /* ERC-20 Allowance Flow */
            <button
              onClick={async () => {
                try {
                  setTxModalStatus("awaiting_wallet");
                  const hash = await approveToken();
                  if (hash) {
                    setTxHash(hash);
                    setTxModalStatus("pending");
                    setTimeout(() => {
                      setTxModalStatus("confirmed");
                      refetchBalances();
                    }, 2000);
                  }
                } catch (err: unknown) {
                  const msg = err instanceof Error ? err.message : String(err);
                  setTxErrorMessage(msg);
                  setTxModalStatus("failed");
                }
              }}
              disabled={isApproving}
              className="w-full h-[45px] rounded-[29px] bg-gradient-to-r from-[#AD46FF] to-[#00B8DB] text-white font-medium text-lg flex items-center justify-center shadow-lg hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isApproving ? "Approving..." : `Approve ${sellToken.symbol}`}
            </button>
          ) : isQuoteLoading ? (
            /* Rule 6: Quote available (loading state) */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-white/20 text-gray-400 font-medium text-base flex items-center justify-center cursor-not-allowed"
            >
              Fetching Quote...
            </button>
          ) : quoteError ? (
            /* Rule 6: Quote available (error / no liquidity state) */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-white/20 text-gray-400 font-medium text-base flex items-center justify-center cursor-not-allowed"
            >
              Insufficient Liquidity
            </button>
          ) : isInsufficientGas ? (
            /* Rule 7: Gas estimation / Sufficient BNB gas balance */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-amber-500/20 border border-amber-500/40 text-amber-300 font-medium text-sm flex items-center justify-center cursor-not-allowed px-3"
            >
              Insufficient BNB for Gas
            </button>
          ) : (
            /* All Validation Passed */
            <button
              onClick={handleAction}
              disabled={
                isSwapping || (priceImpact > 15 && !isHighImpactAcknowledged)
              }
              className="w-full h-[45px] rounded-[29px] bg-white relative flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] hover:opacity-95 active:scale-[0.98] transition-all overflow-hidden disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <div className="absolute left-0 top-0 bottom-0 w-[61px] bg-[#00C3FE]/15 rounded-[31px] flex items-center justify-center">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M14.43 5.93L20.5 12L14.43 18.07M3.5 12H20.33"
                    stroke="#00C3FE"
                    strokeWidth="1.5"
                    strokeMiterlimit="10"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <span className="text-lg font-medium text-[#00C3FE] tracking-[-0.45px]">
                {isSwapping
                  ? "Placing Order..."
                  : activeTab === "limit"
                    ? "Create Limit Order"
                    : "Swap"}
              </span>
            </button>
          )}

          {/* Rate & Route Stats Section */}
          <div className="w-full flex flex-col gap-2.5 px-1 pt-1">
            <div className="flex items-center gap-2.5 text-sm leading-5">
              <span className="text-white font-normal">Rate</span>
              <span className="text-[#38B9FF] font-semibold">
                1 {sellToken.symbol} ≈{" "}
                {exchangeRate > 0 ? exchangeRate.toFixed(2) : "550"}{" "}
                {buyToken.symbol}
              </span>
            </div>

            {activeTab === "limit" ? (
              <div className="w-full flex flex-col border-t border-white/5 pt-2">
                <button
                  onClick={() => setIsLimitSummaryOpen(!isLimitSummaryOpen)}
                  className="w-full flex items-center justify-between text-sm text-white hover:opacity-90"
                >
                  <span className="font-normal text-sm">Limit Summary</span>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    className={`text-[#38B9FF] transition-transform ${isLimitSummaryOpen ? "rotate-180" : ""}`}
                  >
                    <path
                      d="M6 9L12 15L18 9"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {isLimitSummaryOpen && (
                  <div className="flex flex-col gap-2 pt-2 text-xs text-[#C3C5D9] animate-in fade-in duration-150">
                    <div className="flex justify-between">
                      <span>Order Type</span>
                      <span className="text-white">Limit Sell</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Target Price</span>
                      <span className="text-white">
                        {limitPrice || exchangeRate.toFixed(2)}{" "}
                        {buyToken.symbol}
                      </span>
                    </div>
                    {addSL && stopLossPrice && (
                      <div className="flex justify-between text-red-300">
                        <span>Stop Loss Trigger</span>
                        <span>
                          {stopLossPrice} {buyToken.symbol}
                        </span>
                      </div>
                    )}
                    {addTP && takeProfitPrice && (
                      <div className="flex justify-between text-emerald-300">
                        <span>Take Profit Trigger</span>
                        <span>
                          {takeProfitPrice} {buyToken.symbol}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Expires</span>
                      <span className="text-white">{expiry}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Platform Fee</span>
                      <span className="text-white">$0.01</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="w-full flex items-center justify-between border-t border-white/5 pt-2 text-sm">
                  <span className="text-[#C3C5D9] font-normal leading-5">
                    Route
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-white">
                    {routePath.length > 0 ? (
                      routePath.map((sym, i) => (
                        <React.Fragment key={i}>
                          <span
                            className={
                              sym === "WBNB"
                                ? "text-gray-400 font-normal"
                                : "font-normal"
                            }
                          >
                            {sym}
                          </span>
                          {i < routePath.length - 1 && (
                            <span className="text-[#C3C5D9] text-[10px]">
                              &gt;
                            </span>
                          )}
                        </React.Fragment>
                      ))
                    ) : (
                      <>
                        <span className="font-normal">{sellToken.symbol}</span>
                        <span className="text-[#C3C5D9] text-[10px]">&gt;</span>
                        <span className="font-normal">{buyToken.symbol}</span>
                      </>
                    )}
                    <span
                      className={`ml-1 text-[10px] px-1.5 py-0.5 rounded font-medium ${
                        routeType === "Bonding Curve"
                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                          : "bg-[#00C3FE]/20 text-[#00C3FE] border border-[#00C3FE]/30"
                      }`}
                    >
                      {routeType}
                    </span>
                  </div>
                </div>

                {/* Price Impact Indicator (warns amber/red according to spec) */}
                <div className="w-full flex items-center justify-between text-sm">
                  <span className="text-[#C3C5D9] font-normal leading-5">
                    Price Impact
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      priceImpact > 5
                        ? "text-red-400"
                        : priceImpact > 2
                          ? "text-amber-400"
                          : "text-[#00C950]"
                    }`}
                  >
                    {priceImpact < 0.01
                      ? "<0.01%"
                      : `${priceImpact.toFixed(2)}%`}
                  </span>
                </div>

                {/* Minimum Received after slippage */}
                {minimumReceived && (
                  <div className="w-full flex items-center justify-between text-sm">
                    <span className="text-[#C3C5D9] font-normal leading-5">
                      Minimum Received
                    </span>
                    <span className="text-xs font-semibold text-white">
                      {minimumReceived} {buyToken.symbol}
                    </span>
                  </div>
                )}

                <div className="w-full flex items-center justify-between text-sm">
                  <span className="text-[#C3C5D9] font-normal leading-5">
                    Network Fee
                  </span>
                  <div className="flex items-center gap-1 text-xs text-white">
                    <span className="font-normal">&lt; $0.01</span>
                    <span className="text-[#B5C4FF]">⚡</span>
                  </div>
                </div>

                <div className="w-full flex items-center justify-between text-sm">
                  <span className="text-[#C3C5D9] font-normal leading-5">
                    Platform Fee
                  </span>
                  <span className="text-xs font-semibold text-white">
                    $0.01
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Slippage & Transaction Settings Modal */}
        <SlippageSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          slippage={slippage}
          onSlippageChange={(val) => setSlippage(val)}
          deadlineMinutes={deadlineMinutes}
          onDeadlineChange={(val) => setDeadlineMinutes(val)}
        />

        {/* Transaction Lifecycle Feedback Modal */}
        <TransactionLifecycleModal
          isOpen={txModalStatus !== "idle"}
          onClose={() => setTxModalStatus("idle")}
          status={txModalStatus}
          txHash={txHash}
          errorMessage={txErrorMessage}
          sellAmount={sellAmount}
          sellSymbol={sellToken.symbol}
          buyAmount={estimatedReceive}
          buySymbol={buyToken.symbol}
          onRetry={handleAction}
        />

        {/* Unverified / Low Liquidity Token Warning Modal */}
        <TokenWarningModal
          isOpen={Boolean(warningToken)}
          onClose={() => setWarningToken(null)}
          onConfirm={handleConfirmWarningToken}
          token={warningToken}
          reason={warningReason}
        />

        {/* Chart & History Action Toggles */}
        <div className="w-full flex items-center gap-2 justify-start px-1 mt-1">
          <button
            onClick={() =>
              setActiveView(activeView === "chart" ? null : "chart")
            }
            className={`flex items-center gap-1.5 px-3 py-1 rounded-[900px] text-xs transition-all ${
              activeView === "chart"
                ? "bg-[#00C3FE] text-white"
                : "bg-[#013253] text-white hover:bg-[#013253]/80"
            }`}
          >
            <span>Chart</span>
            <EyeSvg className="w-[15px] h-[15px]" />
          </button>

          <button
            onClick={() =>
              setActiveView(activeView === "history" ? null : "history")
            }
            className={`flex items-center gap-1.5 px-3 py-1 rounded-[900px] text-xs transition-all ${
              activeView === "history"
                ? "bg-[#00C3FE] text-white"
                : "bg-[#013253] text-white hover:bg-[#013253]/80"
            }`}
          >
            <span>History</span>
            <EyeSvg className="w-[15px] h-[15px]" />
          </button>
        </div>

        {/* Live Interactive Price Chart */}
        {activeView === "chart" && (
          <div className="w-full mt-2">
            <SwapPriceChart
              sellToken={sellToken}
              buyToken={buyToken}
              currentRate={exchangeRate}
              onClose={() => setActiveView(null)}
            />
          </div>
        )}

        {/* Limit Orders Management & History Table */}
        {activeView === "history" && (
          <div className="w-full mt-2">
            <LimitOrdersTable onClose={() => setActiveView(null)} />
          </div>
        )}

        {/* 4. Token Price Cards (BNB & USDC) - Sparkline charts only visible on desktop */}
        <div className="w-full grid grid-cols-2 gap-2.5 mt-1">
          {/* BNB Card */}
          <div className="w-full min-h-[56px] lg:h-[108px] bg-[#004A7C] rounded-[11px] p-3 flex flex-col justify-between relative overflow-hidden">
            <div className="flex items-center justify-between w-full z-10">
              <div className="flex items-center gap-2">
                <div className="w-[27px] h-[27px] rounded-full overflow-hidden flex items-center justify-center shrink-0">
                  <BNBSvg className="w-[27px] h-[27px] rounded-full" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-white leading-tight">
                    BNB
                  </span>
                  <span className="text-[9px] text-[#C3C5D9] font-medium leading-tight">
                    {formatWalletAddress(TOKEN_LIST[0].address)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className="text-sm font-medium text-white leading-tight">
                  ${Math.round(effectiveBnbPrice)}
                </span>
                <span className="text-[9px] font-medium text-[#67C94D] leading-tight">
                  +0.34%
                </span>
              </div>
            </div>

            {/* Sparkline Graph (Desktop only) */}
            <div className="hidden lg:block w-full h-8 z-10 mt-auto">
              <svg
                className="w-full h-full"
                viewBox="0 0 180 40"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 25 Q 15 35, 30 20 T 60 28 T 90 15 T 120 22 T 150 10 T 180 18"
                  stroke="#67C94D"
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
            </div>
          </div>

          {/* USDC / Alt Token Card */}
          <div className="w-full min-h-[56px] lg:h-[108px] bg-[#004A7C] rounded-[11px] p-3 flex flex-col justify-between relative overflow-hidden">
            <div className="flex items-center justify-between w-full z-10">
              <div className="flex items-center gap-2">
                <div className="w-[27px] h-[27px] rounded-full overflow-hidden flex items-center justify-center shrink-0">
                  <USDCSvg className="w-[27px] h-[27px] rounded-full" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-white leading-tight">
                    USDC
                  </span>
                  <span className="text-[9px] text-[#C3C5D9] font-medium leading-tight">
                    {formatWalletAddress(TOKEN_LIST[2].address)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className="text-sm font-medium text-white leading-tight">
                  $1.00
                </span>
                <span className="text-[9px] font-medium text-[#67C94D] leading-tight">
                  +0.01%
                </span>
              </div>
            </div>

            {/* Sparkline Graph (Desktop only) */}
            <div className="hidden lg:block w-full h-8 z-10 mt-auto">
              <svg
                className="w-full h-full"
                viewBox="0 0 180 40"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 20 Q 20 10, 40 25 T 80 18 T 120 22 T 150 12 T 180 20"
                  stroke="#67C94D"
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* 5. Your Limit orders Accordion Toggle */}
        <div className="w-full max-w-[347px] flex flex-col gap-[15px] mt-3">
          <button
            onClick={() => setIsYourLimitOrdersOpen(!isYourLimitOrdersOpen)}
            className="w-full flex items-center justify-between py-1 cursor-pointer group"
          >
            <span className="text-base font-normal text-white leading-4">
              Your Limit orders
            </span>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              className={`text-[#38B9FF] transition-transform duration-200 ${
                isYourLimitOrdersOpen ? "rotate-180" : ""
              }`}
            >
              <path
                d="M6 9L12 15L18 9"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        {/* 6. History & Orders Section (345px Container) */}
        <div className="w-full max-w-[345px] flex flex-col gap-2.5 mt-1">
          <span className="text-xs font-medium text-white leading-7">
            History
          </span>

          {/* 1. Swap History Item */}
          <div className="w-full bg-[#004A7C] rounded-[15px] p-[20px_26px] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {/* Overlapping token badges (SOL/BNB + USDC) */}
              <div className="relative w-[61px] h-[35px] shrink-0">
                <div className="w-[35px] h-[35px] rounded-full overflow-hidden absolute left-0 top-0 z-0">
                  <BNBSvg className="w-[35px] h-[35px] rounded-full" />
                </div>
                <div className="w-[35px] h-[35px] rounded-full overflow-hidden absolute left-[26px] top-0 z-10 border-2 border-[#004A7C]">
                  <USDCSvg className="w-[35px] h-[35px] rounded-full" />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold text-white leading-tight">
                  20 BNB &rarr; 12,340 USDC
                </span>
                <span className="text-[9px] font-medium text-[#38B9FF] leading-tight">
                  1 BNB &asymp; 617 USDC
                </span>
              </div>
            </div>

            <span className="text-[10px] font-normal text-[#87DDFF] shrink-0">
              3 mths ago
            </span>
          </div>

          {/* 2. Open Order Card */}
          <div className="w-full bg-[#154A7E] rounded-[11px] p-[14px_13px] flex flex-col gap-2">
            <div className="w-full flex items-center justify-between">
              <div className="flex items-center gap-1 border border-[#008C3B] rounded-[90px] px-2 py-0.5">
                <span className="w-1 h-1 rounded-full bg-[#00FF6C]" />
                <span className="text-[9px] font-normal text-[#00FF6C]">
                  Open
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    copyToClipboard("878.7898 BNB");
                    toast.success("Order copied");
                  }}
                  className="w-4 h-4 rounded-full bg-[#2582C9] flex items-center justify-center text-[#00C3FE] hover:opacity-80 active:scale-95 transition-all"
                  aria-label="Copy order"
                >
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                </button>
                <button
                  onClick={() => toast.success("Order link shared")}
                  className="w-4 h-4 rounded-full bg-[#2582C9] flex items-center justify-center text-[#00C3FE] hover:opacity-80 active:scale-95 transition-all"
                  aria-label="Share order"
                >
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                    <polyline points="16 6 12 2 8 6" />
                    <line x1="12" y1="2" x2="12" y2="15" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-[9px]">
              <div className="relative w-[51px] h-[29px] shrink-0">
                <div className="w-[29px] h-[29px] rounded-full overflow-hidden absolute left-0 top-0 z-0">
                  <BNBSvg className="w-[29px] h-[29px] rounded-full" />
                </div>
                <div className="w-[29px] h-[29px] rounded-full overflow-hidden absolute left-[22px] top-0 z-10">
                  <USDCSvg className="w-[29px] h-[29px] rounded-full" />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-normal text-white leading-tight">
                  878.7898 BNB
                </span>
                <span className="text-[11px] font-normal text-white leading-tight">
                  878,898.7898 USDC
                </span>
              </div>
            </div>
          </div>

          {/* 3. Filled Order Card */}
          <div className="w-full bg-[#154A7E] rounded-[11px] p-[14px_13px] flex flex-col gap-2">
            <div className="w-full flex items-center justify-between">
              <div className="flex items-center gap-1 border border-[#777777] rounded-[90px] px-2 py-0.5">
                <span className="w-1 h-1 rounded-full bg-[#F0F0F0]" />
                <span className="text-[9px] font-normal text-[#F0F0F0]">
                  Filled
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    copyToClipboard("878.7898 BNB");
                    toast.success("Order copied");
                  }}
                  className="w-4 h-4 rounded-full bg-[#2582C9] flex items-center justify-center text-[#00C3FE] hover:opacity-80 active:scale-95 transition-all"
                  aria-label="Copy order"
                >
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                </button>
                <button
                  onClick={() => toast.success("Order link shared")}
                  className="w-4 h-4 rounded-full bg-[#2582C9] flex items-center justify-center text-[#00C3FE] hover:opacity-80 active:scale-95 transition-all"
                  aria-label="Share order"
                >
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                    <polyline points="16 6 12 2 8 6" />
                    <line x1="12" y1="2" x2="12" y2="15" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-[9px]">
              <div className="relative w-[51px] h-[29px] shrink-0">
                <div className="w-[29px] h-[29px] rounded-full overflow-hidden absolute left-0 top-0 z-0">
                  <BNBSvg className="w-[29px] h-[29px] rounded-full" />
                </div>
                <div className="w-[29px] h-[29px] rounded-full overflow-hidden absolute left-[22px] top-0 z-10">
                  <USDCSvg className="w-[29px] h-[29px] rounded-full" />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-normal text-white leading-tight">
                  878.7898 BNB
                </span>
                <span className="text-[11px] font-normal text-white leading-tight">
                  878,898.7898 USDC
                </span>
              </div>
            </div>

            {/* Price & Date footer */}
            <div className="flex flex-col gap-1 pt-1">
              <span className="text-[10px] font-semibold text-[#38B9FF] leading-5">
                1 BNB &asymp; 550 USDC
              </span>
              <span className="text-[10px] font-semibold text-[#38B9FF] leading-5">
                30 May, 2026 . 08:34:22 (+01)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Token Selector Modal */}
      <TokenSelectorModal
        isOpen={modalMode !== null}
        onClose={() => setModalMode(null)}
        onSelect={handleTokenSelect}
        selectedToken={modalMode === "sell" ? sellToken : buyToken}
      />
    </div>
  );
}

export default function SwapPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full min-h-screen bg-[#0077D3] flex items-center justify-center text-white text-sm">
          Loading Swap...
        </div>
      }
    >
      <SwapContent />
    </Suspense>
  );
}
