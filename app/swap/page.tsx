/* eslint-disable no-restricted-syntax -- Web3 calldata hex assertions and contract addressing require type assertions */
"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  useAccount,
  useSendTransaction,
  useWriteContract,
  usePublicClient,
} from "wagmi";
import { modal } from "@/context/AppKitProvider";
import {
  parseUnits,
  parseEther,
  formatUnits,
  isAddress,
  getAddress,
  encodeFunctionData,
  erc20Abi,
  maxUint256,
  zeroAddress,
  isHex,
} from "viem";
import { useBNBPriceContext } from "@/web3/hooks/BNBPriceContext";
import {
  formatWalletAddress,
  toPlainString,
  getDynamicFontSize,
  formatMarketPrice,
  formatMarketCap,
} from "@/lib/utils";
import {
  BNB as BNBSvg,
  USDC as USDCSvg,
  ETH as ETHSvg,
  USDT as USDTSvg,
  DAI as DAISvg,
  XVS as XVSSvg,
  Eye as EyeSvg,
} from "@/components/svgs";
import { useRouteTokenSelector } from "@/web3/hooks/useRouteTokenSelector";
import TokenSelectorModal, {
  TokenItem,
  TOKEN_LIST,
  NATIVE_BNB_ADDRESS,
} from "./TokenSelectorModal";
import SlippageSettingsModal from "./SlippageSettingsModal";
import SwipeActionButton from "./SwipeActionButton";
import SwapPriceChart from "./SwapPriceChart";
import LimitOrdersTable from "./LimitOrdersTable";
import SwapHistoryTable from "./SwapHistoryTable";
import TokenWarningModal from "./TokenWarningModal";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { useLimitOrderStore } from "@/store/limitOrderStore";
import toast from "react-hot-toast";

// Imported image variable as per requirement
import bitcoinHeroImg from "@/assets/bitcoin-image.png";

import { useSwapQuote } from "@/web3/hooks/useSwapQuote";
import { useTokenAllowance, WBNB_ABI } from "@/web3/hooks/useTokenAllowance";
import {
  useNativeGasEstimate,
  GasTransaction,
} from "@/web3/hooks/useNativeGasEstimate";
import { useNetworkManager } from "@/web3/hooks/useNetworkManager";
import { useBackendAuth } from "@/web3/hooks/useBackendAuth";
import { useBackendLimitOrders } from "@/web3/hooks/useBackendLimitOrders";
import { fetchTokensSecurityDirect } from "@/web3/hooks/useTokenSecurity";
import TransactionLifecycleModal, {
  TxLifecycleStatus,
} from "@/components/feedback/TransactionLifecycleModal";
import BondingCurveABI from "@/web3/ABIs/bonding-curve.json";
import PancakeRouterABI from "@/web3/ABIs/pancake-swap-v2-router-abi.json";
import { fetchOpenOceanSwap } from "@/lib/api/openocean";
import {
  getHttpStatus,
  pingBackend,
  subscribeServerWake,
} from "@/lib/api/mrfud/client";
import { formatErrorMessage } from "@/lib/utils/errorHandler";
import { useLiveTokenPrices } from "@/web3/hooks/useLiveTokenPrices";
import { recordBackendSwap } from "@/web3/hooks/useBackendSwapHistory";
import { CONSTANTS } from "@/web3/config/constants";
import { resolveLimitOrderType } from "@/lib/utils/tokenMeta";

import { useTokens } from "@/context/TokensContext";
import { useTokenSparklines } from "@/hooks/useTokenSparklines";

function formatSignedPercentage(value: number) {
  if (!Number.isFinite(value) || value === 0) return "0";
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded}`;
}

function canReturnWrappedBnb(error: unknown, submissionStarted: boolean) {
  if (!submissionStarted) return true;

  const status = getHttpStatus(error);
  if (status !== undefined) {
    // 408 and 409 can mean the request or order already moved; only a clean
    // client-side rejection is safe to treat as definite.
    return status >= 400 && status < 500 && status !== 408 && status !== 409;
  }

  // No HTTP response means the wallet or client threw. A refusal there is a
  // definite failure, while anything else is left alone.
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return message.includes("rejected") || message.includes("denied");
}

const formatUsdValue = (val: number) => {
  if (!Number.isFinite(val) || val <= 0) return "0.00";
  if (val >= 1) {
    return val.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (val >= 0.01) {
    return val.toFixed(2);
  }
  return toPlainString(Number(val.toPrecision(4)));
};

export default function SwapPage() {
  const { isConnected, address, chainId } = useAccount();
  const { price: bnbPriceUSD } = useBNBPriceContext();
  const {
    bnb: bnbSparkline,
    usdc: usdcSparkline,
    eth: ethSparkline,
  } = useTokenSparklines();
  const publicClient = usePublicClient();
  const { tokens: launchpadTokens } = useTokens();

  // Supported Network Manager (BSC 56)
  const { isCorrectNetwork, isSwitching, switchToBsc } = useNetworkManager();

  // Web3 Execution Hooks
  const { sendTransactionAsync } = useSendTransaction();
  const { writeContractAsync } = useWriteContract();

  const extraTokenAddresses = useMemo(() => {
    return launchpadTokens
      .map((lp) => lp.contractAddress)
      .filter((addr): addr is string => Boolean(addr));
  }, [launchpadTokens]);

  // Live token price & market cap map (DexScreener, 20s refresh)
  const { prices: livePriceMap } = useLiveTokenPrices(extraTokenAddresses);

  const { sellToken, buyToken, setSellToken, setBuyToken, reverseTokens } =
    useRouteTokenSelector(TOKEN_LIST[0], TOKEN_LIST[1], extraTokenAddresses);

  const [activeTab, setActiveTab] = useState<"swap" | "limit" | "chart">(
    "swap",
  );
  const [activeView, setActiveView] = useState<"chart" | "history" | null>(
    null,
  );
  const [sellAmount, setSellAmount] = useState<string>("");
  const [limitPrice, setLimitPrice] = useState<string>("");
  const [limitTargetMode, setLimitTargetMode] = useState<"price" | "marketCap">(
    "price",
  );
  const [limitTargetSide, setLimitTargetSide] = useState<"sell" | "buy">("buy");
  const [priceType, setPriceType] = useState<"cap" | "market">("cap");
  const [appliedPercentage, setAppliedPercentage] = useState<number | null>(
    null,
  );
  const [customPercentage, setCustomPercentage] = useState<string>("");
  const [isCustomPercentActive, setIsCustomPercentActive] =
    useState<boolean>(false);
  const customPercentInputRef = useRef<HTMLInputElement>(null);
  const [customBalancePercent, setCustomBalancePercent] = useState<string>("");
  const [isSwapping, setIsSwapping] = useState<boolean>(false);
  const [, setSwapProgress] = useState<number>(0);

  // Slippage & Transaction Settings State
  const [userSlippage, setUserSlippage] = useState<number>(1.0);
  const [isAutoSlippage, setIsAutoSlippage] = useState<boolean>(true);
  const [deadlineMinutes, setDeadlineMinutes] = useState<number>(20);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isHighImpactAcknowledged, setIsHighImpactAcknowledged] =
    useState<boolean>(false);

  // Smart Auto-Slippage: automatically adjust to cover token tax if detected
  const maxTokenTax = useMemo(() => {
    return Math.max(
      sellToken.sellTax || 0,
      buyToken.buyTax || 0,
      buyToken.sellTax || 0,
    );
  }, [sellToken.sellTax, buyToken.buyTax, buyToken.sellTax]);

  // Honeypot detection hard block
  const isHoneypotDetected = Boolean(
    sellToken.isHoneypot || buyToken.isHoneypot,
  );

  // Transaction Lifecycle Modal State
  const [txModalStatus, setTxModalStatus] = useState<TxLifecycleStatus>("idle");
  const [txHash, setTxHash] = useState<string | undefined>(undefined);
  const [txErrorMessage, setTxErrorMessage] = useState<string | undefined>(
    undefined,
  );

  // Live on-chain routing & quotes with dynamic slippage & OpenOcean calldata
  const {
    estimatedReceive: liveEstimatedReceive,
    priceImpact,
    effectiveSlippage,
    exchangeRate: liveExchangeRate,
    minimumReceived,
    minOutUnits: exactMinOutUnits,
    routePath,
    routeType,
    platformFee,
    txTo,
    txData,
    txValue,
    isRateLimited,
    isLoading: isQuoteLoading,
    error: quoteError,
  } = useSwapQuote(
    sellToken,
    buyToken,
    sellAmount,
    userSlippage,
    500,
    isAutoSlippage,
    activeTab === "swap",
  );

  // Human-readable platform fee for the swap summary. Prefers USD, then falls
  // back to the input-token amount when no price is available.
  const platformFeeDisplay = useMemo(() => {
    if (!platformFee?.amount) return undefined;
    const usd = platformFee.amountUsd
      ? Number(platformFee.amountUsd)
      : undefined;
    if (usd !== undefined && Number.isFinite(usd) && usd >= 0.01) {
      return `$${usd.toFixed(2)}`;
    }
    try {
      const formatted = formatUnits(
        BigInt(platformFee.amount),
        sellToken.decimals || 18,
      );
      const num = Number(formatted);
      if (!Number.isFinite(num) || num <= 0) {
        return usd !== undefined && Number.isFinite(usd)
          ? "< $0.01"
          : undefined;
      }
      return `${num.toLocaleString(undefined, {
        maximumFractionDigits: 6,
      })} ${platformFee.symbol}`;
    } catch {
      return usd !== undefined && Number.isFinite(usd) ? "< $0.01" : undefined;
    }
  }, [platformFee, sellToken.decimals]);

  // Dynamically resolve target spender based on active swap route (PancakeSwap vs OpenOcean vs Curve vs KyberSwap Limit Order)
  const currentSpender = useMemo(() => {
    if (activeTab === "limit") {
      return CONSTANTS.KYBERSWAP_BSC_LIMIT_ORDER_ADDRESS;
    }
    if (sellToken.curveAddress || buyToken.curveAddress) {
      const curve = (sellToken.curveAddress || buyToken.curveAddress) as string;
      return isAddress(curve) ? getAddress(curve) : undefined;
    }
    if (
      (routeType === "OpenOcean Aggregator" ||
        routeType === "KyberSwap Aggregator") &&
      txTo &&
      isAddress(txTo)
    ) {
      return getAddress(txTo);
    }
    if (routeType === "PancakeSwap V2") {
      return CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS;
    }
    return CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS;
  }, [
    activeTab,
    sellToken.curveAddress,
    buyToken.curveAddress,
    routeType,
    txTo,
  ]);

  // Balance and Allowance Check
  const {
    userBalance,
    needsWrap,
    isInsufficientBalance,
    needsApproval,
    isApproving,
    approveToken,
    wrapBNB,
    unwrapWBNB,
    refetchBalances,
    refetchAllowance,
  } = useTokenAllowance(sellToken, sellAmount, currentSpender);

  const isDirectWrap = sellToken.symbol === "BNB" && buyToken.symbol === "WBNB";
  const isDirectUnwrap =
    sellToken.symbol === "WBNB" && buyToken.symbol === "BNB";

  // Estimate the real native BNB cost of the next on-chain action(s)
  const gasTransactions = useMemo<GasTransaction[] | null>(() => {
    if (!isConnected || !address || !isCorrectNetwork) return null;

    const parsedAmount = parseFloat(sellAmount);
    if (!sellAmount || isNaN(parsedAmount) || parsedAmount <= 0) return null;

    let amountIn: bigint;
    try {
      amountIn = parseUnits(sellAmount, sellToken.decimals || 18);
    } catch {
      return null;
    }

    const wbnbAddress = getAddress(CONSTANTS.WBNB_CONTRACT_ADDRESS);
    const isSellBNB =
      sellToken.symbol === "BNB" ||
      sellToken.address.toLowerCase() === NATIVE_BNB_ADDRESS.toLowerCase();
    const isBuyBNB =
      buyToken.symbol === "BNB" ||
      buyToken.address.toLowerCase() === NATIVE_BNB_ADDRESS.toLowerCase();

    const wrapTransaction: GasTransaction = {
      to: wbnbAddress,
      data: encodeFunctionData({ abi: WBNB_ABI, functionName: "deposit" }),
      value: amountIn,
      fallbackGasUnits: BigInt(60_000),
    };
    const unwrapTransaction: GasTransaction = {
      to: wbnbAddress,
      data: encodeFunctionData({
        abi: WBNB_ABI,
        functionName: "withdraw",
        args: [amountIn],
      }),
      fallbackGasUnits: BigInt(60_000),
    };

    const sellAddress = isAddress(sellToken.address)
      ? getAddress(sellToken.address)
      : undefined;
    const approvalTarget =
      isSellBNB && activeTab === "limit" ? wbnbAddress : sellAddress;
    const approvalTransaction: GasTransaction | undefined =
      currentSpender && approvalTarget
        ? {
            to: approvalTarget,
            data: encodeFunctionData({
              abi: erc20Abi,
              functionName: "approve",
              args: [currentSpender, maxUint256],
            }),
            fallbackGasUnits: BigInt(60_000),
          }
        : undefined;

    // Limit orders are signed off-chain: only wrapping/approval costs gas.
    if (activeTab === "limit") {
      if (needsWrap) return [wrapTransaction];
      if (needsApproval && approvalTransaction) return [approvalTransaction];
      return [];
    }

    if (isDirectWrap) return [wrapTransaction];
    if (isDirectUnwrap) return [unwrapTransaction];

    if (isQuoteLoading || quoteError) return null;
    if (routeType === "Direct") return [];

    const transactions: GasTransaction[] = [];
    if (needsApproval && approvalTransaction) {
      transactions.push(approvalTransaction);
    }

    const targetCurve = sellToken.curveAddress || buyToken.curveAddress;
    if (targetCurve && isAddress(targetCurve)) {
      transactions.push({
        to: getAddress(targetCurve),
        data: isSellBNB
          ? encodeFunctionData({
              abi: BondingCurveABI,
              functionName: "buy",
              args: [BigInt(0), zeroAddress],
            })
          : encodeFunctionData({
              abi: BondingCurveABI,
              functionName: "sell",
              args: [amountIn, BigInt(0), zeroAddress],
            }),
        value: isSellBNB ? amountIn : undefined,
        fallbackGasUnits: BigInt(250_000),
      });
      return transactions;
    }

    if (txTo && txData) {
      transactions.push({
        to: getAddress(txTo),
        data: txData,
        value: txValue ?? BigInt(0),
        fallbackGasUnits: BigInt(350_000),
      });
      return transactions;
    }

    const routerAddress = getAddress(
      CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS,
    );
    const sellRouterAddress = isSellBNB
      ? wbnbAddress
      : isAddress(sellToken.address)
        ? getAddress(sellToken.address)
        : wbnbAddress;
    const buyRouterAddress = isBuyBNB
      ? wbnbAddress
      : isAddress(buyToken.address)
        ? getAddress(buyToken.address)
        : wbnbAddress;
    const sellIsWbnb =
      sellRouterAddress.toLowerCase() === wbnbAddress.toLowerCase();
    const buyIsWbnb =
      buyRouterAddress.toLowerCase() === wbnbAddress.toLowerCase();
    const path: `0x${string}`[] =
      isSellBNB || isBuyBNB || sellIsWbnb || buyIsWbnb
        ? [sellRouterAddress, buyRouterAddress]
        : [sellRouterAddress, wbnbAddress, buyRouterAddress];

    if (isSellBNB) {
      transactions.push({
        to: routerAddress,
        data: encodeFunctionData({
          abi: PancakeRouterABI,
          functionName: "swapExactETHForTokensSupportingFeeOnTransferTokens",
          args: [BigInt(0), path, address, maxUint256],
        }),
        value: amountIn,
        fallbackGasUnits: BigInt(300_000),
      });
    } else if (isBuyBNB) {
      transactions.push({
        to: routerAddress,
        data: encodeFunctionData({
          abi: PancakeRouterABI,
          functionName: "swapExactTokensForETHSupportingFeeOnTransferTokens",
          args: [amountIn, BigInt(0), path, address, maxUint256],
        }),
        fallbackGasUnits: BigInt(300_000),
      });
    } else {
      transactions.push({
        to: routerAddress,
        data: encodeFunctionData({
          abi: PancakeRouterABI,
          functionName: "swapExactTokensForTokensSupportingFeeOnTransferTokens",
          args: [amountIn, BigInt(0), path, address, maxUint256],
        }),
        fallbackGasUnits: BigInt(300_000),
      });
    }

    return transactions;
  }, [
    isConnected,
    address,
    isCorrectNetwork,
    sellAmount,
    sellToken,
    buyToken,
    activeTab,
    needsWrap,
    needsApproval,
    currentSpender,
    isDirectWrap,
    isDirectUnwrap,
    isQuoteLoading,
    quoteError,
    routeType,
    txTo,
    txData,
    txValue,
  ]);

  const { isInsufficientGas, isLoading: isGasEstimateLoading } =
    useNativeGasEstimate(
      isConnected && isCorrectNetwork ? address : undefined,
      gasTransactions,
    );

  // Backend SIWE Session Authentication & DB Limit Orders
  const { isAuthenticated, authenticate } = useBackendAuth();
  const { createOrder: createBackendLimitOrder } = useBackendLimitOrders();
  const [isServerWakingUp, setIsServerWakingUp] = useState<boolean>(false);

  // Ping serverless backend as soon as swap page is visited so it wakes early
  useEffect(() => {
    void pingBackend();
    return subscribeServerWake((waking) => {
      setIsServerWakingUp(waking);
    });
  }, []);

  // Limit specific options
  const [addSL, setAddSL] = useState<boolean>(false);
  const [addTP, setAddTP] = useState<boolean>(false);
  const [stopLossPrice, setStopLossPrice] = useState<string>("");
  const [takeProfitPrice, setTakeProfitPrice] = useState<string>("");
  const [expiry, setExpiry] = useState<string>("7");
  const [isExpiryDropdownOpen, setIsExpiryDropdownOpen] =
    useState<boolean>(false);
  const [isLimitSummaryOpen, setIsLimitSummaryOpen] = useState<boolean>(false);

  // Token Selector Modal State
  const [modalMode, setModalMode] = useState<"sell" | "buy" | null>(null);

  // Token Warning Modal State (GoPlus Security & Low Liquidity)
  const [warningToken, setWarningToken] = useState<TokenItem | null>(null);
  const [warningMode, setWarningMode] = useState<"sell" | "buy">("sell");
  const [warningReason, setWarningReason] = useState<
    "unverified" | "low_liquidity" | "both" | "security_risk"
  >("unverified");
  const [warningRisks, setWarningRisks] = useState<string[]>([]);

  const effectiveBnbPrice =
    bnbPriceUSD && bnbPriceUSD > 0 ? bnbPriceUSD : 714.5;

  const sellTokenLivePrice = useMemo(() => {
    if (sellToken.symbol === "BNB" || sellToken.symbol === "WBNB")
      return effectiveBnbPrice;
    if (
      sellToken.symbol === "USDT" ||
      sellToken.symbol === "USDC" ||
      sellToken.symbol === "DAI"
    )
      return 1.0;
    return sellToken.priceUSD > 0 ? sellToken.priceUSD : 0;
  }, [sellToken, effectiveBnbPrice]);

  const buyTokenLivePrice = useMemo(() => {
    if (buyToken.symbol === "BNB" || buyToken.symbol === "WBNB")
      return effectiveBnbPrice;
    if (
      buyToken.symbol === "USDT" ||
      buyToken.symbol === "USDC" ||
      buyToken.symbol === "DAI"
    )
      return 1.0;
    return buyToken.priceUSD > 0 ? buyToken.priceUSD : 0;
  }, [buyToken, effectiveBnbPrice]);

  const sellTokenMarketCap = useMemo(() => {
    const liveMc = livePriceMap[sellToken.address?.toLowerCase()]?.marketCap;
    if (liveMc && liveMc > 0) return liveMc;
    if (sellToken.marketCap && sellToken.marketCap > 0)
      return sellToken.marketCap;
    if (sellToken.symbol === "BNB" || sellToken.symbol === "WBNB") {
      const bnbMc =
        livePriceMap[NATIVE_BNB_ADDRESS.toLowerCase()]?.marketCap ||
        livePriceMap[CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase()]?.marketCap;
      if (bnbMc && bnbMc > 0) return bnbMc;
    }
    if (sellTokenLivePrice > 0) {
      const supply =
        sellToken.totalSupply && sellToken.totalSupply > 0
          ? sellToken.totalSupply
          : 1_000_000_000;
      return sellTokenLivePrice * supply;
    }
    return 0;
  }, [sellToken, livePriceMap, sellTokenLivePrice]);

  const buyTokenMarketCap = useMemo(() => {
    const liveMc = livePriceMap[buyToken.address?.toLowerCase()]?.marketCap;
    if (liveMc && liveMc > 0) return liveMc;
    if (buyToken.marketCap && buyToken.marketCap > 0) return buyToken.marketCap;
    if (buyToken.symbol === "BNB" || buyToken.symbol === "WBNB") {
      const bnbMc =
        livePriceMap[NATIVE_BNB_ADDRESS.toLowerCase()]?.marketCap ||
        livePriceMap[CONSTANTS.WBNB_CONTRACT_ADDRESS.toLowerCase()]?.marketCap;
      if (bnbMc && bnbMc > 0) return bnbMc;
    }
    if (buyTokenLivePrice > 0) {
      const supply =
        buyToken.totalSupply && buyToken.totalSupply > 0
          ? buyToken.totalSupply
          : 1_000_000_000;
      return buyTokenLivePrice * supply;
    }
    return 0;
  }, [buyToken, livePriceMap, buyTokenLivePrice]);

  // The order type comes from the assets being exchanged. Which token
  // supplies the target price is a separate choice.
  const limitOrderType = resolveLimitOrderType(
    sellToken.symbol,
    buyToken.symbol,
  );

  // Target token based on limit target side
  const targetToken = limitTargetSide === "buy" ? buyToken : sellToken;
  const targetTokenLivePrice =
    limitTargetSide === "buy" ? buyTokenLivePrice : sellTokenLivePrice;
  const targetTokenMarketCap =
    limitTargetSide === "buy" ? buyTokenMarketCap : sellTokenMarketCap;

  // Rate calculation (fallback to USD ratio if quote is not loaded yet)
  const exchangeRate = useMemo(() => {
    if (isDirectWrap || isDirectUnwrap) return 1;
    if (liveExchangeRate > 0) return liveExchangeRate;
    if (sellTokenLivePrice > 0 && buyTokenLivePrice > 0) {
      return sellTokenLivePrice / buyTokenLivePrice;
    }
    return 0;
  }, [
    isDirectWrap,
    isDirectUnwrap,
    liveExchangeRate,
    sellTokenLivePrice,
    buyTokenLivePrice,
  ]);

  // Effective execution rate for limit orders
  const effectiveTargetRate = useMemo(() => {
    const parsed = parseFloat(limitPrice);
    if (isNaN(parsed) || parsed <= 0) return exchangeRate;

    const isBuy = limitTargetSide === "buy";
    if (limitTargetMode === "marketCap") {
      if (targetTokenMarketCap > 0) {
        const ratio = parsed / targetTokenMarketCap;
        return isBuy
          ? ratio > 0
            ? exchangeRate / ratio
            : exchangeRate
          : exchangeRate * ratio;
      }
      return exchangeRate;
    }

    // Price mode
    if (targetTokenLivePrice > 0) {
      const ratio = parsed / targetTokenLivePrice;
      return isBuy
        ? ratio > 0
          ? exchangeRate / ratio
          : exchangeRate
        : exchangeRate * ratio;
    }
    return parsed;
  }, [
    limitPrice,
    limitTargetMode,
    targetTokenMarketCap,
    targetTokenLivePrice,
    limitTargetSide,
    exchangeRate,
  ]);

  // Estimated Receive Amount (Uses live quote for swap, limit price multiplier without slippage for limit)
  const estimatedReceive = useMemo(() => {
    const parsed = parseFloat(sellAmount);
    if (isNaN(parsed) || parsed <= 0) return "";
    if (isDirectWrap || isDirectUnwrap) {
      return toPlainString(parsed.toString());
    }
    if (activeTab === "limit") {
      const rate = effectiveTargetRate > 0 ? effectiveTargetRate : exchangeRate;
      if (rate <= 0) return "";
      const val = parsed * rate;
      return toPlainString(val >= 1 ? val.toFixed(4) : val.toString());
    }
    const fallbackVal =
      exchangeRate > 0
        ? parsed * exchangeRate >= 1
          ? (parsed * exchangeRate).toFixed(4)
          : toPlainString(Number((parsed * exchangeRate).toPrecision(6)))
        : "";
    return toPlainString(liveEstimatedReceive || fallbackVal);
  }, [
    sellAmount,
    isDirectWrap,
    isDirectUnwrap,
    activeTab,
    effectiveTargetRate,
    exchangeRate,
    liveEstimatedReceive,
  ]);

  // Synchronize limit price when Market Price type is active
  useEffect(() => {
    if (activeTab === "limit" && priceType === "market") {
      const currentPrice =
        targetTokenLivePrice > 0 ? targetTokenLivePrice : exchangeRate;
      const currentCap = targetTokenMarketCap;
      const timer = setTimeout(() => {
        if (limitTargetMode === "marketCap") {
          setLimitPrice(
            currentCap > 0
              ? toPlainString(Math.round(currentCap).toString())
              : "0",
          );
        } else {
          setLimitPrice(
            currentPrice > 0 ? formatMarketPrice(currentPrice) : "0.00",
          );
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [
    activeTab,
    priceType,
    targetTokenLivePrice,
    targetTokenMarketCap,
    limitTargetMode,
    exchangeRate,
  ]);

  // Value in USD
  const sellValueUSD = useMemo(() => {
    const parsed = parseFloat(sellAmount);
    if (isNaN(parsed) || parsed <= 0) return "0.00";
    if (activeTab === "swap" && liveExchangeRate > 0 && buyTokenLivePrice > 0) {
      return formatUsdValue(parsed * liveExchangeRate * buyTokenLivePrice);
    }
    return formatUsdValue(parsed * sellTokenLivePrice);
  }, [
    sellAmount,
    activeTab,
    liveExchangeRate,
    buyTokenLivePrice,
    sellTokenLivePrice,
  ]);

  const buyValueUSD = useMemo(() => {
    const parsed = parseFloat(estimatedReceive);
    if (isNaN(parsed) || parsed <= 0) return "0.00";
    return formatUsdValue(parsed * buyTokenLivePrice);
  }, [estimatedReceive, buyTokenLivePrice]);

  const alternateLimitCap = useMemo(() => {
    const parsed = parseFloat(limitPrice);
    if (isNaN(parsed) || parsed <= 0) return "0.00";

    if (limitTargetMode === "marketCap") {
      if (targetTokenMarketCap > 0 && targetTokenLivePrice > 0) {
        const impliedPrice =
          targetTokenLivePrice * (parsed / targetTokenMarketCap);
        return formatMarketPrice(impliedPrice);
      }
      return "0.00";
    }

    if (targetTokenLivePrice > 0 && targetTokenMarketCap > 0) {
      const impliedCap = targetTokenMarketCap * (parsed / targetTokenLivePrice);
      return formatMarketCap(impliedCap).replace(/^\$/, "");
    }
    return "0.00";
  }, [limitPrice, limitTargetMode, targetTokenMarketCap, targetTokenLivePrice]);

  // Swap the token pair. In both tabs the sell input stays on top and the
  // buy input stays below; only the coins (and amounts) are exchanged.
  const handleReverseTokens = () => {
    reverseTokens();
    if (estimatedReceive) {
      setSellAmount(estimatedReceive);
    }
  };

  // Select token with GoPlus Security Scan
  const handleTokenSelect = async (token: TokenItem) => {
    // If custom token, perform GoPlus security audit check via backend endpoint
    if (token.isCustom && isAddress(token.address)) {
      try {
        const secMap = await fetchTokensSecurityDirect([token.address]);
        const secData = secMap[token.address.toLowerCase()];

        if (secData) {
          token.isHoneypot = secData.isHoneypot;
          token.buyTax = secData.buyTax;
          token.sellTax = secData.sellTax;
          token.securityRisks = secData.risks;

          if (!secData.isSafe || secData.risks.length > 0) {
            setWarningToken(token);
            setWarningMode(modalMode === "buy" ? "buy" : "sell");
            setWarningReason("security_risk");
            setWarningRisks(secData.risks);
            setModalMode(null);
            return;
          }
        }
      } catch {
        // Continue if check fails
      }
    }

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
      setWarningRisks(token.securityRisks || []);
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

  // Approval handler for ERC-20 / BEP-20 tokens (auto-executes swap immediately after approval)
  const handleApprove = async () => {
    if (isInsufficientGas) {
      toast.error("Insufficient BNB for gas");
      return;
    }
    try {
      setTxModalStatus("awaiting_wallet");
      const hash = await approveToken();
      if (hash) {
        setTxHash(hash);
        setTxModalStatus("pending");

        // Trust the on-chain allowance instead of only receipt polling: some
        // wallets replace (speed up) the tx hash, which leaves receipt polling
        // waiting forever even though the approval is already mined.
        const requiredAllowance = parseUnits(
          sellAmount,
          sellToken.decimals || 18,
        );
        let isApproved = false;

        for (let attempt = 0; attempt < 36; attempt += 1) {
          const result = await refetchAllowance().catch(() => undefined);
          const allowance = result?.data;
          if (typeof allowance === "bigint" && allowance >= requiredAllowance) {
            isApproved = true;
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 2_500));
        }

        if (!isApproved && publicClient) {
          const receipt = await publicClient
            .waitForTransactionReceipt({
              hash,
              timeout: 30_000,
              pollingInterval: 2_000,
              onReplaced: () => {},
            })
            .catch(() => undefined);
          if (receipt) {
            if (receipt.status !== "success") {
              throw new Error("Approval transaction reverted on-chain.");
            }
            isApproved = true;
          }
        }

        if (!isApproved) {
          throw new Error(
            "Approval was submitted but not confirmed yet. Please check the explorer and try again.",
          );
        }

        refetchBalances();
        toast.dismiss("approve-toast");
        if (activeTab === "limit") {
          toast.success(
            `Approved ${sellToken.symbol}! Creating limit order...`,
          );
          await performLimitOrder();
        } else {
          toast.success(`Approved ${sellToken.symbol}! Proceeding to swap...`);
          await performMarketSwap();
        }
      }
    } catch (err: unknown) {
      toast.dismiss("approve-toast");
      const msg = err instanceof Error ? err.message : String(err);
      setTxErrorMessage(msg);
      setTxModalStatus("failed");
    }
  };

  // 2. MARKET SWAP FLOW (Live On-Chain Transaction Execution)
  const performMarketSwap = async () => {
    if (!address) {
      toast.error("Please connect your wallet first.");
      return;
    }
    if (!isCorrectNetwork) {
      await switchToBsc();
      return;
    }
    setIsSwapping(true);
    setSwapProgress(15);
    setTxHash(undefined);
    setTxErrorMessage(undefined);
    setTxModalStatus("awaiting_wallet");

    try {
      toast.loading("Please confirm transaction in your wallet...", {
        id: "swap-tx",
      });

      let hash: `0x${string}` | undefined = undefined;
      const ZERO_ADDRESS =
        "0x0000000000000000000000000000000000000000" satisfies `0x${string}`;

      // Case A: Internal Mr. FUD Bonding Curve Swap
      const targetCurve = sellToken.curveAddress || buyToken.curveAddress;
      if (targetCurve && isAddress(targetCurve)) {
        const curveAddress = targetCurve;

        if (sellToken.symbol === "BNB") {
          // Buy curve token with BNB
          const minOut = exactMinOutUnits
            ? BigInt(exactMinOutUnits)
            : minimumReceived
              ? parseUnits(minimumReceived, buyToken.decimals || 18)
              : BigInt(0);

          hash = await writeContractAsync({
            address: curveAddress,
            abi: BondingCurveABI,
            functionName: "buy",
            args: [minOut, ZERO_ADDRESS],
            value: parseEther(sellAmount),
          });
        } else {
          // Sell curve token for BNB
          const amountIn = parseUnits(sellAmount, sellToken.decimals || 18);
          const minEthOut = exactMinOutUnits
            ? BigInt(exactMinOutUnits)
            : minimumReceived
              ? parseEther(minimumReceived)
              : BigInt(0);

          hash = await writeContractAsync({
            address: curveAddress,
            abi: BondingCurveABI,
            functionName: "sell",
            args: [amountIn, minEthOut, ZERO_ADDRESS],
          });
        }
      } else {
        // Handle DEX aggregator with graceful on-chain fallback
        let openOceanSuccess = false;

        if (
          routeType === "OpenOcean Aggregator" ||
          routeType === "KyberSwap Aggregator" ||
          (txTo && txData)
        ) {
          let execTo = txTo;
          let execData = txData;
          let execValue = txValue;

          if (!execTo || !execData) {
            const isSellBNB =
              sellToken.symbol === "BNB" ||
              sellToken.address.toLowerCase() ===
                NATIVE_BNB_ADDRESS.toLowerCase();
            const isBuyBNB =
              buyToken.symbol === "BNB" ||
              buyToken.address.toLowerCase() ===
                NATIVE_BNB_ADDRESS.toLowerCase();

            try {
              const swapRes = await fetchOpenOceanSwap({
                chainId: chainId ?? 56,
                account: address,
                inTokenAddress: isSellBNB
                  ? "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE"
                  : sellToken.address,
                outTokenAddress: isBuyBNB
                  ? "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE"
                  : buyToken.address,
                amount: sellAmount,
                inTokenDecimals: sellToken.decimals || 18,
                slippage: effectiveSlippage.toString(),
              });

              if (
                swapRes.code === 200 &&
                swapRes.data?.to &&
                isHex(swapRes.data?.data)
              ) {
                execTo = swapRes.data.to;
                execData = swapRes.data.data;
                execValue = swapRes.data.value
                  ? BigInt(swapRes.data.value)
                  : isSellBNB
                    ? parseEther(sellAmount)
                    : BigInt(0);
              }
            } catch (ooErr) {
              console.warn(
                "OpenOcean swap preparation failed or rate-limited. Falling back to PancakeSwap V2:",
                ooErr,
              );
            }
          }

          if (execTo && execData) {
            try {
              hash = await sendTransactionAsync({
                to: execTo as `0x${string}`,
                data: execData as `0x${string}`,
                value: execValue || BigInt(0),
              });
              openOceanSuccess = true;
            } catch (txErr) {
              // If user rejected wallet approval, propagate error directly
              const errStr = String(txErr);
              if (
                errStr.includes("User rejected") ||
                errStr.includes("User denied")
              ) {
                throw txErr;
              }
              console.warn(
                "OpenOcean execution rejected on-chain, falling back to PancakeSwap V2 router:",
                txErr,
              );
            }
          }
        }

        // Case C: Standard PancakeSwap V2 Execution (Direct or Fallback)
        if (!openOceanSuccess) {
          if (!address) {
            throw new Error("Wallet not connected");
          }
          const routerAddress = CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS;
          const WBNB = CONSTANTS.WBNB_CONTRACT_ADDRESS;
          const isSellBNB =
            sellToken.symbol === "BNB" ||
            sellToken.address.toLowerCase() ===
              NATIVE_BNB_ADDRESS.toLowerCase();
          const isBuyBNB =
            buyToken.symbol === "BNB" ||
            buyToken.address.toLowerCase() === NATIVE_BNB_ADDRESS.toLowerCase();
          const sellAddress = isSellBNB
            ? WBNB
            : isAddress(sellToken.address)
              ? sellToken.address
              : WBNB;
          const buyAddress = isBuyBNB
            ? WBNB
            : isAddress(buyToken.address)
              ? buyToken.address
              : WBNB;

          const path: `0x${string}`[] =
            isSellBNB ||
            isBuyBNB ||
            sellAddress.toLowerCase() === WBNB.toLowerCase() ||
            buyAddress.toLowerCase() === WBNB.toLowerCase()
              ? [sellAddress, buyAddress]
              : [sellAddress, WBNB, buyAddress];

          const deadline = BigInt(
            Math.floor(Date.now() / 1000) + (deadlineMinutes || 20) * 60,
          );
          const amountInUnits = parseUnits(
            sellAmount,
            sellToken.decimals || 18,
          );
          const minOutUnits = exactMinOutUnits
            ? BigInt(exactMinOutUnits)
            : parseUnits(
                minimumReceived && parseFloat(minimumReceived) > 0
                  ? minimumReceived
                  : "0",
                buyToken.decimals || 18,
              );

          if (isSellBNB) {
            hash = await writeContractAsync({
              address: routerAddress,
              abi: PancakeRouterABI,
              functionName:
                "swapExactETHForTokensSupportingFeeOnTransferTokens",
              args: [minOutUnits, path, address, deadline],
              value: amountInUnits,
            });
          } else if (isBuyBNB) {
            hash = await writeContractAsync({
              address: routerAddress,
              abi: PancakeRouterABI,
              functionName:
                "swapExactTokensForETHSupportingFeeOnTransferTokens",
              args: [amountInUnits, minOutUnits, path, address, deadline],
            });
          } else {
            hash = await writeContractAsync({
              address: routerAddress,
              abi: PancakeRouterABI,
              functionName:
                "swapExactTokensForTokensSupportingFeeOnTransferTokens",
              args: [amountInUnits, minOutUnits, path, address, deadline],
            });
          }
        }
      }

      if (!hash) {
        throw new Error("No transaction was executed.");
      }

      setTxHash(hash);
      setSwapProgress((prev) => Math.max(prev, 50));
      setTxModalStatus("pending");
      toast.loading("Transaction pending on BSC...", { id: "swap-tx" });

      recordBackendSwap({
        walletAddress: address,
        txHash: hash,
        chainId: 56,
        inToken:
          sellToken.symbol === "BNB" ? NATIVE_BNB_ADDRESS : sellToken.address,
        outToken:
          buyToken.symbol === "BNB" ? NATIVE_BNB_ADDRESS : buyToken.address,
        amount: sellAmount,
        outDecimals: buyToken.decimals || 18,
        inDecimals: sellToken.decimals || 18,
        status: "pending",
      });

      if (publicClient) {
        // Fast-fail if the transaction never reaches the BSC mempool (e.g.
        // MetaMask dropped/rejected it after returning a hash) instead of
        // waiting the full 45s receipt timeout.
        const pollReceiptOrDrop = async () => {
          const deadline = Date.now() + 45_000;
          const mempoolGraceDeadline = Date.now() + 6_000;

          while (Date.now() < deadline) {
            const receipt = await publicClient
              .getTransactionReceipt({ hash })
              .catch(() => undefined);
            if (receipt) return { status: "mined" as const, receipt };

            if (Date.now() >= mempoolGraceDeadline) {
              const tx = await publicClient
                .getTransaction({ hash })
                .catch(() => undefined);
              if (!tx) {
                return { status: "dropped" as const };
              }
            }

            await new Promise((resolve) => setTimeout(resolve, 2_000));
          }

          const finalTx = await publicClient
            .getTransaction({ hash })
            .catch(() => undefined);
          return finalTx
            ? { status: "timeout" as const }
            : { status: "dropped" as const };
        };

        const outcome = await pollReceiptOrDrop();

        if (outcome.status === "dropped") {
          recordBackendSwap({
            walletAddress: address,
            txHash: hash,
            chainId: 56,
            inToken:
              sellToken.symbol === "BNB"
                ? NATIVE_BNB_ADDRESS
                : sellToken.address,
            outToken:
              buyToken.symbol === "BNB" ? NATIVE_BNB_ADDRESS : buyToken.address,
            amount: sellAmount,
            outDecimals: buyToken.decimals || 18,
            inDecimals: sellToken.decimals || 18,
            status: "failed",
          });
          const droppedMsg =
            "Transaction failed or was dropped before reaching BSC. Please check your wallet and try again.";
          setTxErrorMessage(droppedMsg);
          setTxModalStatus("failed");
          toast.error(droppedMsg, { id: "swap-tx" });
          return;
        }

        if (outcome.status === "timeout") {
          const slowMsg =
            "Transaction submitted. Confirmation is taking longer than usual, check BscScan.";
          setTxErrorMessage(slowMsg);
          setTxModalStatus("failed");
          toast.error(slowMsg, { id: "swap-tx" });
          setSwapProgress(100);
          return;
        }

        const { receipt } = outcome;

        if (receipt.status === "success") {
          // Progress arrow to end of runway right when swap completes
          setSwapProgress(100);
          setTxModalStatus("confirmed");
          await refetchBalances();
          recordBackendSwap({
            walletAddress: address,
            txHash: hash,
            chainId: 56,
            inToken:
              sellToken.symbol === "BNB"
                ? NATIVE_BNB_ADDRESS
                : sellToken.address,
            outToken:
              buyToken.symbol === "BNB" ? NATIVE_BNB_ADDRESS : buyToken.address,
            amount: sellAmount,
            outAmount: estimatedReceive,
            outDecimals: buyToken.decimals || 18,
            inDecimals: sellToken.decimals || 18,
            status: "confirmed",
          });
          toast.success(
            `Swapped ${sellAmount} ${sellToken.symbol} for ${estimatedReceive} ${buyToken.symbol}!`,
            { id: "swap-tx" },
          );
          setSellAmount("");
        } else {
          recordBackendSwap({
            walletAddress: address,
            txHash: hash,
            chainId: 56,
            inToken:
              sellToken.symbol === "BNB"
                ? NATIVE_BNB_ADDRESS
                : sellToken.address,
            outToken:
              buyToken.symbol === "BNB" ? NATIVE_BNB_ADDRESS : buyToken.address,
            amount: sellAmount,
            outDecimals: buyToken.decimals || 18,
            inDecimals: sellToken.decimals || 18,
            status: "failed",
          });
          throw new Error("Transaction reverted on-chain.");
        }
      }
    } catch (err: unknown) {
      const msg = formatErrorMessage(
        err,
        "Swap execution failed. Please verify token slippage and balance.",
      );
      setTxErrorMessage(msg);
      setTxModalStatus("failed");
      toast.error(msg, { id: "swap-tx" });
    } finally {
      setIsSwapping(false);
    }
  };

  // Single-swipe limit order pipeline: wrap (if needed) -> approve -> sign/submit.
  // The user should never have to perform the WBNB plumbing themselves.
  const performLimitOrder = async () => {
    if (!publicClient || !address) {
      toast.error("Wallet not ready. Please reconnect and try again.");
      return;
    }

    if (!isCorrectNetwork) {
      await switchToBsc();
      return;
    }

    const wbnbAddress = getAddress(CONSTANTS.WBNB_CONTRACT_ADDRESS);
    const limitSpender = getAddress(
      CONSTANTS.KYBERSWAP_BSC_LIMIT_ORDER_ADDRESS,
    );
    const isSellNativeBnb = sellToken.symbol === "BNB";
    const isSellWbnb = sellToken.symbol === "WBNB";
    const makerDecimals = sellToken.decimals || 18;
    const amountInUnits = parseUnits(sellAmount, makerDecimals);
    const makerAssetAddress = isSellNativeBnb
      ? wbnbAddress
      : isSellWbnb
        ? wbnbAddress
        : getAddress(sellToken.address);

    setIsSwapping(true);
    setSwapProgress(10);
    setTxModalStatus("awaiting_wallet");
    toast.loading("Preparing your limit order...", {
      id: "limit-order-flow",
    });

    // Only the shortfall wrapped by this attempt may be returned on failure.
    let wrappedShortfall: bigint | null = null;
    let orderSubmissionStarted = false;

    try {
      // Authenticate first so a rejected signature never costs gas.
      if (!isAuthenticated) {
        toast.loading("Connecting to server...", {
          id: "limit-order-flow",
        });
        const authSuccess = await authenticate({ silent: true });
        if (!authSuccess) {
          toast.dismiss("limit-order-flow");
          setTxModalStatus("idle");
          setIsSwapping(false);
          return;
        }
      }

      // 1. Wrap only the WBNB shortfall. Native BNB is never sent to the
      // limit-order contract directly.
      if (isSellNativeBnb || isSellWbnb) {
        const currentWbnb = (await publicClient.readContract({
          address: wbnbAddress,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [address],
        })) as bigint;

        if (currentWbnb < amountInUnits) {
          const shortfall = amountInUnits - currentWbnb;
          setSwapProgress(25);
          setTxModalStatus("awaiting_wallet");
          toast.loading("Preparing your limit order...", {
            id: "limit-order-flow",
          });

          const wrapHash = await writeContractAsync({
            address: wbnbAddress,
            abi: WBNB_ABI,
            functionName: "deposit",
            value: shortfall,
          });

          // Record the wrapped amount before waiting: if the receipt lookup
          // times out the deposit may still have mined, and the rollback needs
          // to know what to return.
          wrappedShortfall = shortfall;

          setTxHash(wrapHash);
          setTxModalStatus("pending");
          setSwapProgress(40);

          const wrapReceipt = await publicClient.waitForTransactionReceipt({
            hash: wrapHash,
            timeout: 120_000,
            pollingInterval: 2_000,
            onReplaced: () => {},
          });
          if (wrapReceipt.status !== "success") {
            wrappedShortfall = null;
            throw new Error(
              "Could not prepare the BNB required for this order.",
            );
          }
          await refetchBalances();
        }
      }

      // 2. Approve the maker asset (WBNB when paying with BNB) for the
      // limit-order contract if the current allowance is insufficient.
      const currentAllowance = (await publicClient.readContract({
        address: makerAssetAddress,
        abi: erc20Abi,
        functionName: "allowance",
        args: [address, limitSpender],
      })) as bigint;

      if (currentAllowance < amountInUnits) {
        setSwapProgress(55);
        setTxModalStatus("awaiting_wallet");

        const approveHash = await writeContractAsync({
          address: makerAssetAddress,
          abi: erc20Abi,
          functionName: "approve",
          args: [limitSpender, maxUint256],
        });

        setTxHash(approveHash);
        setTxModalStatus("pending");
        setSwapProgress(70);

        let allowanceReady = false;
        for (let attempt = 0; attempt < 36; attempt += 1) {
          const nextAllowance = (await publicClient
            .readContract({
              address: makerAssetAddress,
              abi: erc20Abi,
              functionName: "allowance",
              args: [address, limitSpender],
            })
            .catch(() => undefined)) as bigint | undefined;
          if (nextAllowance !== undefined && nextAllowance >= amountInUnits) {
            allowanceReady = true;
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 2_500));
        }

        if (!allowanceReady) {
          const receipt = await publicClient
            .waitForTransactionReceipt({
              hash: approveHash,
              timeout: 30_000,
              pollingInterval: 2_000,
              onReplaced: () => {},
            })
            .catch(() => undefined);
          if (!receipt || receipt.status !== "success") {
            throw new Error("Approval is still pending. Please try again.");
          }
        }

        await refetchAllowance();
        await refetchBalances();
      }

      // 3. Build and submit the signed limit order at the user's target price.
      setSwapProgress(85);
      setTxModalStatus("awaiting_wallet");

      const targetRateNum =
        effectiveTargetRate > 0 ? effectiveTargetRate : exchangeRate;
      const marketRateNum = exchangeRate > 0 ? exchangeRate : targetRateNum;
      const targetOutput =
        targetRateNum > 0
          ? (parseFloat(sellAmount) * targetRateNum).toFixed(4)
          : (parseFloat(sellAmount) * parseFloat(limitPrice || "1")).toFixed(4);

      // Backend's percentage is applied against the market taker amount.
      const priceAdjustmentPercent =
        marketRateNum > 0 && targetRateNum > 0
          ? Number(((marketRateNum / targetRateNum - 1) * 100).toFixed(2))
          : 0;

      const nowMs = Date.now();
      const parsedDays = parseFloat(expiry);
      const expiryDays =
        Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : 7;
      const expiryDurationMs = expiryDays * 24 * 60 * 60 * 1000;
      const expireTime = (nowMs + expiryDurationMs).toString();

      const takerAsset =
        buyToken.symbol === "BNB" || buyToken.symbol === "WBNB"
          ? CONSTANTS.WBNB_CONTRACT_ADDRESS
          : buyToken.address;

      const currentTargetPrice =
        limitPrice ||
        toPlainString(
          exchangeRate >= 1
            ? exchangeRate >= 100
              ? exchangeRate.toFixed(2)
              : exchangeRate.toFixed(4)
            : exchangeRate.toPrecision(4),
        );

      const orderResult = (await createBackendLimitOrder({
        makerAsset: makerAssetAddress,
        takerAsset,
        makerAmount: sellAmount,
        takerAmount: targetOutput,
        makerDecimals,
        takerDecimals: buyToken.decimals || 18,
        expireTime,
        priceType,
        priceAdjustmentPercent,
        targetPrice: currentTargetPrice,
        targetPriceType: limitTargetMode,
        targetTokenSymbol: targetToken.symbol,
        onStatusUpdate: (st) => {
          if (st === "submitting") {
            orderSubmissionStarted = true;
          }
          setTxModalStatus(st);
        },
      })) as
        | { orderHash?: string; data?: { orderHash?: string } }
        | string
        | undefined;

      const createdOrderHash =
        typeof orderResult === "string"
          ? orderResult
          : orderResult?.orderHash || orderResult?.data?.orderHash;

      useLimitOrderStore.getState().addOrder({
        walletAddress: address,
        orderType: limitOrderType,
        priceType,
        sellTokenSymbol: sellToken.symbol,
        buyTokenSymbol: buyToken.symbol,
        sellAmount,
        buyAmount: targetOutput,
        targetPrice: currentTargetPrice,
        targetPriceType: limitTargetMode,
        targetTokenSymbol: targetToken.symbol,
        stopLossPrice: addSL ? stopLossPrice : undefined,
        takeProfitPrice: addTP ? takeProfitPrice : undefined,
        expiry,
        orderHash: createdOrderHash,
        txHash: createdOrderHash,
      });

      setSwapProgress(100);
      setTxModalStatus("confirmed");
      await refetchBalances();
      toast.success(
        `Limit order created: ${sellAmount} ${sellToken.symbol} at ${currentTargetPrice} ${buyToken.symbol}!`,
        { id: "limit-order-flow" },
      );
      setSellAmount("");
      setLimitPrice("");
      setAppliedPercentage(null);
      setIsSwapping(false);
    } catch (err: unknown) {
      const msg = formatErrorMessage(
        err,
        "Failed to place limit order. Please check your token allowance and unreserved balance.",
      );
      setTxErrorMessage(msg);
      setTxModalStatus("failed");
      toast.error(msg, { id: "limit-order-flow" });

      if (
        wrappedShortfall !== null &&
        canReturnWrappedBnb(err, orderSubmissionStarted)
      ) {
        try {
          toast.loading("Returning your wrapped BNB...", {
            id: "limit-order-rollback",
          });
          const unwrapHash = await writeContractAsync({
            address: wbnbAddress,
            abi: WBNB_ABI,
            functionName: "withdraw",
            args: [wrappedShortfall],
          });
          const unwrapReceipt = await publicClient.waitForTransactionReceipt({
            hash: unwrapHash,
            timeout: 120_000,
            pollingInterval: 2_000,
            onReplaced: () => {},
          });
          if (unwrapReceipt.status !== "success") {
            throw new Error("Unwrap transaction reverted.");
          }
          await refetchBalances();
          toast.success(
            "Limit order failed, so your wrapped BNB was returned.",
            { id: "limit-order-rollback" },
          );
        } catch {
          toast.error(
            "Your limit order failed and the WBNB is still in your wallet. Unwrap it from the swap panel.",
            { id: "limit-order-rollback" },
          );
        }
      } else if (wrappedShortfall !== null) {
        toast(
          "Your order may have reached the server, so WBNB was left in your wallet. Check your open orders before unwrapping.",
          { id: "limit-order-rollback", icon: "⚠️", duration: 8000 },
        );
      }

      setIsSwapping(false);
    }
  };

  // Live on-chain swap and EIP-712 limit order creation
  const handleAction = async () => {
    if (!isConnected || !address) {
      modal.open();
      return;
    }

    if (!isCorrectNetwork) {
      await switchToBsc();
      return;
    }

    if (isHoneypotDetected) {
      toast.error("Cannot swap honeypot token: trading is blocked.");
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

    if (isInsufficientGas) {
      toast.error("Insufficient BNB for gas");
      return;
    }

    // Limit orders run their own one-swipe pipeline (wrap -> approve -> sign).
    if (activeTab === "limit") {
      await performLimitOrder();
      return;
    }

    if (needsApproval && !isDirectWrap && !isDirectUnwrap && !needsWrap) {
      await handleApprove();
      return;
    }

    // A. DIRECT WRAP (BNB -> WBNB)
    if (isDirectWrap) {
      try {
        setIsSwapping(true);
        setSwapProgress(20);
        setTxModalStatus("awaiting_wallet");
        const hash = await wrapBNB(sellAmount);
        if (hash) {
          setSwapProgress(100);
          setTxHash(hash);
          setTxModalStatus("confirmed");
          recordBackendSwap({
            walletAddress: address,
            txHash: hash,
            chainId: 56,
            inToken: NATIVE_BNB_ADDRESS,
            outToken: CONSTANTS.WBNB_CONTRACT_ADDRESS,
            amount: sellAmount,
            outAmount: sellAmount,
            outDecimals: 18,
            inDecimals: 18,
            status: "confirmed",
          });
          setSellAmount("");
        } else {
          setTxModalStatus("idle");
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setTxErrorMessage(msg);
        setTxModalStatus("failed");
      } finally {
        setIsSwapping(false);
      }
      return;
    }

    // B. DIRECT UNWRAP (WBNB -> BNB)
    if (isDirectUnwrap) {
      try {
        setIsSwapping(true);
        setSwapProgress(20);
        setTxModalStatus("awaiting_wallet");
        const hash = await unwrapWBNB(sellAmount);
        if (hash) {
          setSwapProgress(100);
          setTxHash(hash);
          setTxModalStatus("confirmed");
          recordBackendSwap({
            walletAddress: address,
            txHash: hash,
            chainId: 56,
            inToken: CONSTANTS.WBNB_CONTRACT_ADDRESS,
            outToken: NATIVE_BNB_ADDRESS,
            amount: sellAmount,
            outAmount: sellAmount,
            outDecimals: 18,
            inDecimals: 18,
            status: "confirmed",
          });
          setSellAmount("");
        } else {
          setTxModalStatus("idle");
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setTxErrorMessage(msg);
        setTxModalStatus("failed");
      } finally {
        setIsSwapping(false);
      }
      return;
    }

    // 2. MARKET SWAP FLOW
    await performMarketSwap();
  };

  // 1-Click Retry with increased slippage
  const handleIncreaseSlippageRetry = () => {
    setIsAutoSlippage(false);
    setUserSlippage((prev) => Math.max(prev * 2, 2.0));
    setTxModalStatus("idle");
    setTimeout(() => {
      handleAction();
    }, 200);
  };

  // Percentage adjust helper for limit order target price & market cap
  const computeLimitPrice = (
    pct: number,
    side: "sell" | "buy" = limitTargetSide,
    mode: "price" | "marketCap" = limitTargetMode,
  ) => {
    const isBuy = side === "buy";
    const currentPrice = isBuy ? buyTokenLivePrice : sellTokenLivePrice;
    const currentCap = isBuy ? buyTokenMarketCap : sellTokenMarketCap;
    const baseRate = exchangeRate > 0 ? exchangeRate : 1;

    if (mode === "marketCap") {
      if (currentCap > 0) {
        const targetCap = currentCap * (1 + pct / 100);
        return toPlainString(Math.round(targetCap).toString());
      }
      const targetRate = isBuy
        ? baseRate / (1 + pct / 100)
        : baseRate * (1 + pct / 100);
      return formatMarketPrice(targetRate);
    }

    if (currentPrice > 0) {
      const targetP = currentPrice * (1 + pct / 100);
      return formatMarketPrice(targetP);
    }
    const targetRate = isBuy
      ? baseRate / (1 + pct / 100)
      : baseRate * (1 + pct / 100);
    return formatMarketPrice(targetRate);
  };

  // Positive targets wait for a higher sell price, negative targets wait for a
  // cheaper buy price. The label follows the sign the user is currently on.
  const isBuyCheaper =
    appliedPercentage === null
      ? limitOrderType === "Limit Buy"
      : appliedPercentage < 0;

  const applyLimitPercentage = (pct: number) => {
    const bounded = Math.max(-99.99, Math.min(1000, pct));
    setAppliedPercentage(bounded);
    setCustomPercentage(formatSignedPercentage(bounded));
    setPriceType("cap");
    setLimitPrice(computeLimitPrice(bounded));
  };

  const limitDirectionSign = isBuyCheaper ? -1 : 1;

  const handleToggleLimitDirection = () => {
    const basePct = appliedPercentage ?? (isBuyCheaper ? -10 : 10);
    const nextPct = basePct === 0 ? (isBuyCheaper ? 10 : -10) : -basePct;
    applyLimitPercentage(nextPct);
  };

  const handleResetToMarket = () => {
    setPriceType("market");
    setAppliedPercentage(null);
    setCustomPercentage("");
    setIsCustomPercentActive(false);

    const currentPrice =
      targetTokenLivePrice > 0 ? targetTokenLivePrice : exchangeRate;
    const currentCap = targetTokenMarketCap;

    setLimitPrice(
      limitTargetMode === "marketCap"
        ? currentCap > 0
          ? toPlainString(Math.round(currentCap).toString())
          : "0"
        : currentPrice > 0
          ? formatMarketPrice(currentPrice)
          : "0.00",
    );
  };

  const handleCustomPercentageChange = (val: string) => {
    const clean = val.trim();
    setCustomPercentage(clean);

    const numeric = Number(clean);
    if (!clean || !Number.isFinite(numeric)) {
      setAppliedPercentage(null);
      return;
    }

    const signedVal = Math.max(-99.99, Math.min(1000, numeric));
    setAppliedPercentage(signedVal);
    setPriceType("cap");
    setLimitPrice(computeLimitPrice(signedVal));
  };

  // Switch which side of the pair (the token above or the token below) the
  // user is targeting, without moving the input fields around.
  const toggleLimitTargetToken = () => {
    const nextSide: "sell" | "buy" = limitTargetSide === "buy" ? "sell" : "buy";
    setLimitTargetSide(nextSide);
    const pct = appliedPercentage ?? 0;
    setLimitPrice(computeLimitPrice(pct, nextSide));
  };

  const toggleLimitTargetMode = () => {
    const nextMode = limitTargetMode === "price" ? "marketCap" : "price";
    setLimitTargetMode(nextMode);
    const pct = appliedPercentage ?? 0;
    setLimitPrice(computeLimitPrice(pct, limitTargetSide, nextMode));
  };

  // Ticker items populated with real live data
  const baseTickerTokens = [
    {
      symbol: "BNB",
      price: `$${bnbSparkline.priceUSD > 0 ? bnbSparkline.priceUSD.toFixed(2) : Math.round(effectiveBnbPrice)}`,
      change: `${bnbSparkline.isPositive ? "+" : ""}${bnbSparkline.change24h.toFixed(2)}%`,
      isPositive: bnbSparkline.isPositive,
      Icon: BNBSvg,
    },
    {
      symbol: "USDC",
      price: `$${usdcSparkline.priceUSD > 0 ? usdcSparkline.priceUSD.toFixed(2) : "1.00"}`,
      change: `${usdcSparkline.isPositive ? "+" : ""}${usdcSparkline.change24h.toFixed(2)}%`,
      isPositive: usdcSparkline.isPositive,
      Icon: USDCSvg,
    },
    {
      symbol: "ETH",
      price: `$${ethSparkline.priceUSD > 0 ? ethSparkline.priceUSD.toFixed(2) : "2500.00"}`,
      change: `${ethSparkline.isPositive ? "+" : ""}${ethSparkline.change24h.toFixed(2)}%`,
      isPositive: ethSparkline.isPositive,
      Icon: ETHSvg,
    },
    {
      symbol: "USDT",
      price: "$1.00",
      change: "+0.01%",
      isPositive: true,
      Icon: USDTSvg,
    },
    {
      symbol: "DAI",
      price: "$1.00",
      change: "+0.00%",
      isPositive: true,
      Icon: DAISvg,
    },
    {
      symbol: "XVS",
      price: "$5.85",
      change: "+0.45%",
      isPositive: true,
      Icon: XVSSvg,
    },
  ];

  // Repeat sequence cleanly to populate full banner width
  const tickerItems = [...baseTickerTokens, ...baseTickerTokens];

  return (
    <div className="w-full min-h-screen bg-[#0077D3] text-white flex flex-col items-center pb-24 overflow-x-hidden">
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
                <span
                  className={`text-xs font-normal leading-4 ${
                    item.isPositive ? "text-[#67C94D]" : "text-[#FF4B4B]"
                  }`}
                >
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
                Trade, Swap, and Predict. All Onchain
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
        <div className="w-full rounded-[20px] bg-[#154A7E] border border-[#424656]/10 shadow-[0px_25px_40.9px_-12px_rgba(0,0,0,0.16)] backdrop-blur-[20px] p-[17px] flex flex-col gap-5">
          {/* Header Tab Bar */}
          <div className="w-full flex items-center justify-between">
            <div className="flex items-center gap-[5px]">
              <button
                onClick={() => {
                  setActiveTab("swap");
                  setIsSwapping(false);
                  setSwapProgress(0);
                }}
                className={`px-[14px] py-[6px] rounded-[101px] font-geist text-[10px] leading-[16px] transition-colors cursor-pointer ${
                  activeTab === "swap"
                    ? "bg-[#1370C2] text-[#00C3FE]"
                    : "text-[#A2DAEC] hover:text-white"
                }`}
              >
                Swap
              </button>
              <button
                onClick={() => {
                  setActiveTab("limit");
                  setIsSwapping(false);
                  setSwapProgress(0);
                }}
                className={`px-[14px] py-[6px] rounded-[101px] font-geist text-[10px] leading-[16px] transition-colors cursor-pointer ${
                  activeTab === "limit"
                    ? "bg-[#1370C2] text-[#00C3FE]"
                    : "text-[#A2DAEC] hover:text-white"
                }`}
              >
                Limit
              </button>
            </div>

            <div className="flex items-center gap-2">
              {activeTab === "swap" && (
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
                  <span>{isAutoSlippage ? "Auto" : `${userSlippage}%`}</span>
                </button>
              )}
            </div>
          </div>

          {/* Smart Auto-Slippage Notification Note */}
          {activeTab === "swap" && maxTokenTax > 0 && (
            <div className="w-full px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 flex items-center justify-between animate-in fade-in duration-150">
              <span>
                ⚡ Slippage auto-set to {effectiveSlippage}% to cover{" "}
                {maxTokenTax}% coin fee
              </span>
            </div>
          )}

          {/* Swap Inputs Wrapper */}
          <div className="w-full relative flex flex-col gap-1.5">
            {/* "You Pay" (Sell) Section with Insufficient Balance Error Styling */}
            <div
              className={`order-1 w-full bg-[#031C32] rounded-[20px] p-[16px_17px_22px] flex flex-col gap-2 transition-all border ${
                isInsufficientBalance
                  ? "border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.15)]"
                  : "border-transparent"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="font-geist text-[9px] font-bold text-[#FA3C39] tracking-[1.2px] uppercase leading-4">
                    SELL
                  </span>
                  {isConnected && (
                    <span className="font-geist text-[10px] text-gray-400 font-medium">
                      (
                      {parseFloat(userBalance) > 0
                        ? parseFloat(userBalance) < 0.0001
                          ? "<0.0001"
                          : parseFloat(userBalance).toFixed(4)
                        : "0"}{" "}
                      {sellToken.symbol})
                    </span>
                  )}
                </div>
                {isInsufficientBalance && (
                  <span className="font-geist text-[10px] text-red-400 font-semibold animate-pulse">
                    Insufficient Balance
                  </span>
                )}
              </div>

              <div className="w-full flex items-center justify-between gap-4">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={sellAmount}
                  onFocus={() => {
                    void pingBackend();
                  }}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9.]/g, "");
                    const parts = raw.split(".");
                    const clean =
                      parts.length > 2
                        ? `${parts[0]}.${parts.slice(1).join("")}`
                        : raw;
                    setSellAmount(clean);
                  }}
                  className={`w-full bg-transparent font-geist font-light text-white placeholder-[rgba(195,197,217,0.3)] outline-none leading-[39px] transition-all ${getDynamicFontSize(sellAmount)}`}
                />

                <button
                  onClick={() => setModalMode("sell")}
                  className="flex items-center gap-1.5 bg-[#174975] border border-[rgba(66,70,86,0.1)] rounded-full px-2.5 py-1.5 min-w-max shadow-sm hover:opacity-90 active:scale-95 transition-all cursor-pointer"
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
                      <span className="font-geist text-[9px] font-bold text-white uppercase">
                        {sellToken.symbol.slice(0, 2)}
                      </span>
                    )}
                  </div>
                  <span className="font-geist text-xs font-medium text-[#DFE2F2] leading-6">
                    {sellToken.symbol}
                  </span>
                  {sellToken.isVerified && <VerifiedBadge size="sm" />}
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
                <span className="font-inter text-sm font-normal text-[rgba(195,197,217,0.6)] leading-5">
                  ${sellValueUSD}
                </span>

                {/* Connected Wallet Quick Percentage Selectors */}
                {isConnected && (
                  <div className="flex items-center gap-1">
                    {[25, 50, 75].map((pct) => (
                      <button
                        key={pct}
                        onClick={() => {
                          setCustomBalancePercent(pct.toString());
                          const val = (
                            parseFloat(userBalance) *
                            (pct / 100)
                          ).toFixed(4);
                          setSellAmount(parseFloat(val) > 0 ? val : "");
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                          customBalancePercent === pct.toString()
                            ? "bg-[#00C3FE] text-black font-bold"
                            : "bg-white/5 hover:bg-white/15 text-gray-300 hover:text-white"
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                    <button
                      onClick={() => {
                        setCustomBalancePercent("100");
                        setSellAmount(userBalance);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                        customBalancePercent === "100"
                          ? "bg-[#00C3FE] text-black"
                          : "bg-[#00C3FE]/20 hover:bg-[#00C3FE]/30 text-[#00C3FE]"
                      }`}
                    >
                      MAX
                    </button>
                    <div className="flex items-center bg-white/5 border border-white/15 rounded px-1 py-0.5 max-w-[48px]">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="%"
                        value={customBalancePercent}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(
                            /[^0-9]/g,
                            "",
                          );
                          if (digitsOnly === "") {
                            setCustomBalancePercent("");
                            return;
                          }
                          const intVal = parseInt(digitsOnly, 10);
                          const bounded = Math.max(0, Math.min(100, intVal));
                          setCustomBalancePercent(bounded.toString());
                          if (parseFloat(userBalance) > 0) {
                            const calculated = (
                              parseFloat(userBalance) *
                              (bounded / 100)
                            ).toFixed(4);
                            setSellAmount(
                              parseFloat(calculated) > 0 ? calculated : "",
                            );
                          }
                        }}
                        className="w-6 bg-transparent text-right font-geist text-[10px] text-white placeholder-gray-400 outline-none leading-none font-medium"
                      />
                      <span className="font-geist text-[9px] text-[#38B9FF] leading-none">
                        %
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Middle Direction Reverse Button */}
            <div className="relative z-10 order-2 flex items-center justify-center -my-[27px] pointer-events-none">
              <button
                onClick={handleReverseTokens}
                title={
                  activeTab === "limit"
                    ? "Swap the sell and buy tokens"
                    : "Reverse tokens"
                }
                className="pointer-events-auto w-12 h-12 rounded-full bg-[#174975] border-4 border-[#0A0E19] flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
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
            <div className="order-3 w-full bg-[#031C32] rounded-[20px] p-[16px_17px] flex flex-col gap-2">
              <span className="font-geist text-[9px] font-bold text-[#67C94D] tracking-[1.2px] uppercase leading-4">
                BUY
              </span>

              <div className="w-full flex items-center justify-between gap-4">
                <input
                  type="text"
                  readOnly
                  placeholder="0.00"
                  value={toPlainString(estimatedReceive)}
                  className={`w-full bg-transparent font-geist font-light text-white placeholder-[rgba(195,197,217,0.3)] outline-none leading-[39px] transition-all ${
                    isQuoteLoading && activeTab === "swap"
                      ? "animate-pulse opacity-70"
                      : ""
                  } ${getDynamicFontSize(estimatedReceive)}`}
                />

                <button
                  onClick={() => setModalMode("buy")}
                  className="flex items-center gap-1.5 bg-[#174975] border border-[rgba(66,70,86,0.1)] rounded-full px-2.5 py-1.5 min-w-max shadow-sm hover:opacity-90 active:scale-95 transition-all cursor-pointer"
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
                      <span className="font-geist text-[9px] font-bold text-white uppercase">
                        {buyToken.symbol.slice(0, 2)}
                      </span>
                    )}
                  </div>
                  <span className="font-geist text-xs font-medium text-[#DFE2F2] leading-6">
                    {buyToken.symbol}
                  </span>
                  {buyToken.isVerified && <VerifiedBadge size="sm" />}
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

              <span
                className={`font-inter text-sm font-normal text-[rgba(195,197,217,0.6)] leading-5 ${
                  isQuoteLoading && activeTab === "swap" ? "animate-pulse" : ""
                }`}
              >
                ${buyValueUSD}
              </span>
            </div>

            {/* Limit Order Specific Controls */}
            {activeTab === "limit" && (
              <div className="order-4 w-full flex flex-col gap-3 pt-1.5 mt-2 animate-in fade-in duration-200">
                <div className="w-full bg-[#031C32] rounded-[20px] p-[16px_17px] flex flex-col gap-2.5">
                  {/* Live Market Price & Price Cap (Market Cap) Reference Bar */}
                  <div className="w-full flex items-center justify-between text-[10px] text-gray-400 px-0.5 gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[#87DDFF] font-medium">Price:</span>
                      <span className="text-white font-medium">
                        ${formatMarketPrice(targetTokenLivePrice)}
                      </span>
                      {targetTokenMarketCap > 0 && (
                        <>
                          <span className="text-[#2E6C85]">•</span>
                          <span className="text-[#87DDFF] font-medium">
                            MCap:
                          </span>
                          <span className="text-white font-medium">
                            {formatMarketCap(targetTokenMarketCap)}
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={toggleLimitTargetToken}
                      title="Switch which token's price and market cap the limit target uses"
                      className="flex items-center gap-1 text-[#38B9FF] hover:underline font-medium text-[10px] cursor-pointer shrink-0"
                    >
                      <span>Target: {targetToken.symbol}</span>
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20 17H4M4 17L8 13M4 17L8 21M4 7H20M20 7L16 3M20 7L16 11" />
                      </svg>
                    </button>
                  </div>

                  {/* Middle Row: Input + alternate cap value on the left & Price ⇄ button on the right */}
                  <div className="w-full flex items-center justify-between gap-3 pt-0.5">
                    <div className="flex-1 min-w-0 flex flex-col">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={limitPrice}
                        onChange={(e) => {
                          const rawVal = e.target.value.replace(/[^0-9.]/g, "");
                          const parts = rawVal.split(".");
                          const val =
                            parts.length > 2
                              ? `${parts[0]}.${parts.slice(1).join("")}`
                              : rawVal;
                          setLimitPrice(val);
                          setPriceType("cap");
                          const num = parseFloat(val);
                          const currentBase =
                            limitTargetMode === "marketCap"
                              ? targetTokenMarketCap
                              : targetTokenLivePrice > 0
                                ? targetTokenLivePrice
                                : exchangeRate;
                          if (!isNaN(num) && num > 0 && currentBase > 0) {
                            const diff =
                              ((num - currentBase) / currentBase) * 100;
                            const rounded = Math.round(diff * 10) / 10;
                            setAppliedPercentage(rounded);
                            setCustomPercentage(
                              formatSignedPercentage(rounded),
                            );
                          } else {
                            setAppliedPercentage(null);
                            setCustomPercentage("");
                          }
                        }}
                        className={`w-full bg-transparent font-geist font-light text-white placeholder-[rgba(195,197,217,0.3)] outline-none leading-tight transition-all ${getDynamicFontSize(limitPrice)}`}
                      />
                      <span className="font-inter text-xs text-[rgba(195,197,217,0.6)] font-normal -mt-0.5">
                        {alternateLimitCap}
                      </span>
                    </div>

                    {/* Price ⇄ toggle button */}
                    <button
                      type="button"
                      onClick={toggleLimitTargetMode}
                      className="box-border flex items-center justify-center px-2 py-1.5 gap-1.5 h-[31px] bg-[#174975] hover:bg-[#1e588b] border border-white/10 rounded-full transition-all shrink-0 cursor-pointer self-center"
                    >
                      <span className="font-geist text-xs text-[#DFE2F2] font-normal">
                        {limitTargetMode === "marketCap" ? "MCap" : "Price"}
                      </span>
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#2E6C85"
                        strokeWidth="2"
                        className="text-[#2E6C85]"
                      >
                        <path
                          d="M20 17H4M4 17L8 13M4 17L8 21M4 7H20M20 7L16 3M20 7L16 11"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>

                  {/* Direction toggle & reset to live market */}
                  <div className="w-full flex items-center justify-between gap-2 pt-1.5">
                    <button
                      type="button"
                      onClick={handleToggleLimitDirection}
                      title="Switch between buying cheaper and selling higher"
                      className="h-6 px-2 rounded-[5px] bg-[#174975] hover:bg-[#1e588b] border border-[#38B9FF]/30 flex items-center gap-1 font-geist text-[10px] sm:text-[11px] font-medium text-[#87DDFF] hover:text-white transition-all cursor-pointer"
                    >
                      {isBuyCheaper ? (
                        <svg
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 5v14" />
                          <path d="m19 12-7 7-7-7" />
                        </svg>
                      ) : (
                        <svg
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 19V5" />
                          <path d="m5 12 7-7 7 7" />
                        </svg>
                      )}
                      {isBuyCheaper ? "Buy cheaper" : "Sell higher"}
                    </button>

                    <button
                      type="button"
                      onClick={handleResetToMarket}
                      title="Reset the target to the live market value"
                      className={`h-6 px-2 rounded-[5px] font-geist text-[10px] sm:text-[11px] font-medium transition-all cursor-pointer ${
                        priceType === "market"
                          ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                          : "bg-[#174975] hover:bg-[#1e588b] text-[#489ECC] hover:text-white"
                      }`}
                    >
                      Market
                    </button>
                  </div>

                  {/* Preset Pills & Custom Percentage Input */}
                  {(() => {
                    const presetPercentages = [10, 20, 50];
                    return (
                      <div className="w-full flex items-center gap-1 pt-1 overflow-x-auto no-scrollbar">
                        {presetPercentages.map((pct) => {
                          const signedPct = limitDirectionSign * pct;
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => {
                                setIsCustomPercentActive(false);
                                applyLimitPercentage(signedPct);
                              }}
                              className={`flex-1 h-6 min-w-[32px] px-1 rounded-[5px] font-geist text-[10px] sm:text-[11px] font-medium flex items-center justify-center transition-all cursor-pointer ${
                                appliedPercentage === signedPct &&
                                !isCustomPercentActive
                                  ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                                  : "bg-[#174975] hover:bg-[#1e588b] text-[#489ECC] hover:text-white"
                              }`}
                            >
                              {`${signedPct > 0 ? "+" : ""}${signedPct}%`}
                            </button>
                          );
                        })}

                        {/* Custom Percentage Input Option */}
                        {isCustomPercentActive ? (
                          <div className="h-6 px-1.5 min-w-[56px] max-w-[72px] rounded-[5px] bg-[#174975] flex items-center justify-center gap-0.5 border border-[#38B9FF] text-white shrink-0">
                            <input
                              ref={customPercentInputRef}
                              type="text"
                              inputMode="text"
                              placeholder="-10"
                              autoFocus
                              value={customPercentage}
                              onChange={(e) =>
                                handleCustomPercentageChange(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === "Escape") {
                                  setIsCustomPercentActive(false);
                                }
                              }}
                              onBlur={() => {
                                if (!customPercentage)
                                  setIsCustomPercentActive(false);
                              }}
                              className="w-9 bg-transparent text-right font-geist text-xs text-white placeholder-gray-400 outline-none leading-none"
                            />
                            <span className="font-geist text-xs text-[#38B9FF] leading-none">
                              %
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomPercentActive(true);
                              setTimeout(
                                () => customPercentInputRef.current?.focus(),
                                20,
                              );
                            }}
                            title="Input percentage yourself"
                            className={`h-6 px-1.5 min-w-[48px] rounded-[5px] font-geist text-[10px] sm:text-[11px] font-medium flex items-center justify-center gap-0.5 cursor-pointer transition-all shrink-0 ${
                              appliedPercentage !== null &&
                              !presetPercentages.includes(appliedPercentage)
                                ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                                : "bg-[#174975] hover:bg-[#1e588b] text-white"
                            }`}
                          >
                            {appliedPercentage !== null &&
                            !presetPercentages.includes(appliedPercentage) &&
                            customPercentage ? (
                              <span>{customPercentage}%</span>
                            ) : (
                              <span>Custom</span>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })()}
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
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={stopLossPrice}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/[^0-9.]/g, "");
                            const parts = raw.split(".");
                            const clean =
                              parts.length > 2
                                ? `${parts[0]}.${parts.slice(1).join("")}`
                                : raw;
                            setStopLossPrice(clean);
                          }}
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
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={takeProfitPrice}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/[^0-9.]/g, "");
                            const parts = raw.split(".");
                            const clean =
                              parts.length > 2
                                ? `${parts[0]}.${parts.slice(1).join("")}`
                                : raw;
                            setTakeProfitPrice(clean);
                          }}
                          className="w-24 bg-transparent text-right text-xs text-white placeholder-gray-500 outline-none"
                        />
                        <span className="text-[10px] text-gray-400">
                          {buyToken.symbol}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Expiry Combo Box */}
                <div className="w-full flex items-center justify-between px-1 relative">
                  <span className="font-inter text-sm font-medium text-white tracking-[-0.45px]">
                    Expiry
                  </span>

                  <div className="relative">
                    <div className="h-7 bg-[#0077D3] border border-[#2582C9] rounded-[8px] px-2.5 flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        aria-label="Expiry in days"
                        value={expiry}
                        onFocus={() => setIsExpiryDropdownOpen(true)}
                        onChange={(e) => {
                          setExpiry(e.target.value);
                          setIsExpiryDropdownOpen(true);
                        }}
                        onBlur={() => {
                          const num = parseFloat(expiry);
                          if (!Number.isFinite(num) || num <= 0) {
                            setExpiry("7");
                          }
                          setIsExpiryDropdownOpen(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === "Escape") {
                            setIsExpiryDropdownOpen(false);
                            e.currentTarget.blur();
                          }
                        }}
                        placeholder="7"
                        className="w-10 bg-transparent font-inter text-[10px] text-white placeholder:text-white/50 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <span className="font-inter text-[10px] text-white/80 select-none">
                        {Number(expiry) === 1 ? "day" : "days"}
                      </span>
                      <button
                        type="button"
                        aria-label="Toggle expiry options"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setIsExpiryDropdownOpen(!isExpiryDropdownOpen);
                        }}
                        className="text-[#38B9FF] hover:opacity-90 cursor-pointer flex items-center"
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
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

                    {isExpiryDropdownOpen && (
                      <div className="absolute right-0 top-8 z-30 w-24 bg-[#154A7E] border border-[#38B9FF] rounded-[8px] shadow-xl py-1 flex flex-col overflow-hidden">
                        {["1", "7", "14", "30"].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setExpiry(opt);
                              setIsExpiryDropdownOpen(false);
                            }}
                            className={`px-3 py-1.5 text-[11px] text-left hover:bg-white/10 ${expiry === opt ? "text-[#00C3FE] font-bold" : "text-white"}`}
                          >
                            {opt === "1" ? "1 day" : `${opt} days`}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* DEX Aggregator Rate Limit Notification Banner */}
          {isRateLimited && !isHoneypotDetected && (
            <div className="w-full rounded-xl p-3 text-xs flex items-center justify-between gap-2.5 bg-[#00C3FE]/10 border border-[#00C3FE]/30 text-[#DFE2F2] animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <span className="text-sm">⚡</span>
                <span className="text-[11px] leading-tight">
                  Aggregator busy, auto-routing via{" "}
                  <strong className="text-white">PancakeSwap V2</strong> router.
                </span>
              </div>
              <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#00C3FE]/20 text-[#00C3FE] uppercase tracking-wider">
                Fallback Active
              </span>
            </div>
          )}

          {/* Honeypot Hard Block Banner */}
          {isHoneypotDetected && (
            <div className="w-full rounded-xl p-3.5 text-xs flex flex-col gap-1.5 bg-red-500/20 border border-red-500/50 text-red-200 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 font-bold text-red-300">
                <span>🚨 Honeypot Detected</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                This token contract prevents users from selling. Trading is
                hard-blocked to protect your funds from total loss.
              </p>
            </div>
          )}

          {/* Insufficient Liquidity Alert Box */}
          {quoteError &&
            sellAmount &&
            parseFloat(sellAmount) > 0 &&
            !isHoneypotDetected && (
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

          {/* 2-Tier Price Impact Safeguard (3% Warning / 5% Confirm Checkbox) */}
          {priceImpact > 3 && sellAmount && !isHoneypotDetected && (
            <div
              className={`w-full rounded-xl p-3 text-xs flex flex-col gap-2 border ${
                priceImpact > 5
                  ? "bg-red-500/15 border-red-500/30 text-red-300"
                  : "bg-amber-500/15 border-amber-500/30 text-amber-300"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <span>
                  ⚠️{" "}
                  {priceImpact > 5
                    ? "High Price Impact Warning"
                    : "Moderate Price Impact"}
                </span>
                <span className="ml-auto font-bold">
                  {priceImpact.toFixed(2)}%
                </span>
              </div>
              <p className="text-[11px] opacity-90 leading-tight">
                {priceImpact > 5
                  ? "Trading this pair will cause significant value loss due to shallow pool liquidity. Confirmation required."
                  : "A moderate price impact may result in receiving slightly fewer tokens than expected."}
              </p>

              {priceImpact > 5 && (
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
                    I understand I will receive less value and wish to proceed
                  </span>
                </label>
              )}
            </div>
          )}

          {/* All 7 Validation Rules mapped directly to CTA Button */}
          {isHoneypotDetected ? (
            /* Honeypot Hard Block Button */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-red-500/20 border border-red-500/40 text-red-300 font-bold text-sm flex items-center justify-center cursor-not-allowed"
            >
              Honeypot Detected (Trading Disabled)
            </button>
          ) : !isConnected ? (
            /* Rule 1: Wallet connected */
            <button
              onClick={handleAction}
              className="w-full h-[45px] rounded-[29px] bg-white text-[#00C3FE] font-inter font-medium text-[18px] leading-[28px] tracking-[-0.45px] flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
            >
              Connect wallet
            </button>
          ) : !isCorrectNetwork ? (
            /* Rule 2: Supported network */
            <button
              onClick={switchToBsc}
              disabled={isSwitching}
              className="w-full h-[45px] rounded-[29px] bg-amber-500 hover:bg-amber-600 text-black font-inter font-semibold text-base flex items-center justify-center shadow-lg transition-all cursor-pointer"
            >
              {isSwitching
                ? "Switching Network..."
                : "Switch to BNB Smart Chain"}
            </button>
          ) : sellToken.symbol === buyToken.symbol ||
            (!isDirectWrap &&
              !isDirectUnwrap &&
              sellToken.address.toLowerCase() ===
                buyToken.address.toLowerCase()) ? (
            /* Rule 3: Different sell and buy tokens */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-white/20 text-gray-400 font-inter font-medium text-base flex items-center justify-center cursor-not-allowed"
            >
              Select Different Tokens
            </button>
          ) : !sellAmount || parseFloat(sellAmount) <= 0 ? (
            /* Rule 4: Amount > 0 (At Rest / Idle - Exactly Matching Figma Image 1) */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-[#013253] relative flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] cursor-not-allowed overflow-hidden"
            >
              <div className="absolute top-0 bottom-0 left-0 w-[61px] h-[45px] bg-[#FFFFFF] rounded-[31px] flex items-center justify-center pointer-events-none z-10 shadow-sm">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#38B9FF"
                  strokeWidth="2"
                  className="text-[#38B9FF]"
                >
                  <path
                    d="M14.43 5.93L20.5 12L14.43 18.07M3.5 12H20.33"
                    stroke="#38B9FF"
                    strokeWidth="2"
                    strokeMiterlimit="10"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="font-inter text-[18px] font-medium leading-[28px] tracking-[-0.45px] text-[#2F6786] z-0 select-none">
                {activeTab === "limit" ? "Create Limit Order" : "Swap"}
              </span>
            </button>
          ) : isInsufficientBalance ? (
            /* Rule 5: Balance sufficient */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-[#013253] relative flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] cursor-not-allowed overflow-hidden"
            >
              <div className="absolute top-0 bottom-0 left-0 w-[61px] h-[45px] bg-[#FFFFFF] rounded-[31px] flex items-center justify-center pointer-events-none z-10 shadow-sm">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#38B9FF"
                  strokeWidth="2"
                  className="text-[#38B9FF]"
                >
                  <path
                    d="M14.43 5.93L20.5 12L14.43 18.07M3.5 12H20.33"
                    stroke="#38B9FF"
                    strokeWidth="2"
                    strokeMiterlimit="10"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="font-inter text-[18px] font-medium leading-[28px] tracking-[-0.45px] text-[#2F6786] z-0 select-none">
                Insufficient {sellToken.symbol} Balance
              </span>
            </button>
          ) : isInsufficientGas ? (
            /* Rule 7: Gas estimation */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-[#013253] relative flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] cursor-not-allowed overflow-hidden"
            >
              <div className="absolute top-0 bottom-0 left-0 w-[61px] h-[45px] bg-[#FFFFFF] rounded-[31px] flex items-center justify-center pointer-events-none z-10 shadow-sm">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#38B9FF"
                  strokeWidth="2"
                  className="text-[#38B9FF]"
                >
                  <path
                    d="M14.43 5.93L20.5 12L14.43 18.07M3.5 12H20.33"
                    stroke="#38B9FF"
                    strokeWidth="2"
                    strokeMiterlimit="10"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="font-inter text-[18px] font-medium leading-[28px] tracking-[-0.45px] text-[#2F6786] z-0 select-none">
                Insufficient BNB for Gas
              </span>
            </button>
          ) : !isDirectWrap &&
            !isDirectUnwrap &&
            isQuoteLoading &&
            activeTab === "swap" ? (
            /* Rule 6: Quote available (loading state) */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-[#013253] relative flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] cursor-not-allowed overflow-hidden"
            >
              <div className="absolute top-0 bottom-0 left-0 w-[61px] h-[45px] bg-[#FFFFFF] rounded-[31px] flex items-center justify-center pointer-events-none z-10 shadow-sm">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#38B9FF"
                  strokeWidth="2"
                  className="text-[#38B9FF]"
                >
                  <path
                    d="M14.43 5.93L20.5 12L14.43 18.07M3.5 12H20.33"
                    stroke="#38B9FF"
                    strokeWidth="2"
                    strokeMiterlimit="10"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="font-inter text-[18px] font-medium leading-[28px] tracking-[-0.45px] text-[#2F6786] z-0 select-none">
                Fetching Quote...
              </span>
            </button>
          ) : needsApproval &&
            !isDirectWrap &&
            !isDirectUnwrap &&
            activeTab !== "limit" ? (
            /* ERC-20 Allowance Flow */
            <SwipeActionButton
              label={`Approve & Swap ${sellToken.symbol}`}
              pendingLabel="Approving..."
              onAction={handleApprove}
              isPending={isApproving}
              disabled={isGasEstimateLoading}
            />
          ) : !isDirectWrap && !isDirectUnwrap && quoteError ? (
            /* Rule 6: Quote available (error state) */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-[#013253] relative flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] cursor-not-allowed overflow-hidden"
            >
              <div className="absolute top-0 bottom-0 left-0 w-[61px] h-[45px] bg-[#FFFFFF] rounded-[31px] flex items-center justify-center pointer-events-none z-10 shadow-sm">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#38B9FF"
                  strokeWidth="2"
                  className="text-[#38B9FF]"
                >
                  <path
                    d="M14.43 5.93L20.5 12L14.43 18.07M3.5 12H20.33"
                    stroke="#38B9FF"
                    strokeWidth="2"
                    strokeMiterlimit="10"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="font-inter text-[18px] font-medium leading-[28px] tracking-[-0.45px] text-[#2F6786] z-0 select-none">
                Insufficient Liquidity
              </span>
            </button>
          ) : (
            /* All Validation Passed - Ready to Swap / Limit */
            <SwipeActionButton
              label={activeTab === "limit" ? "Create Limit Order" : "Swap"}
              pendingLabel={
                isServerWakingUp
                  ? "Connecting to server..."
                  : activeTab === "limit"
                    ? "Creating Order..."
                    : "Swapping..."
              }
              onAction={handleAction}
              isPending={isSwapping}
              disabled={
                isGasEstimateLoading ||
                (!isDirectWrap &&
                  !isDirectUnwrap &&
                  priceImpact > 5 &&
                  !isHighImpactAcknowledged)
              }
            />
          )}

          {/* Rate & Route Stats Section */}
          <div className="w-full flex flex-col gap-2.5 px-1 pt-1">
            <div className="flex items-center gap-2.5 text-sm leading-5">
              <span className="font-inter text-white font-normal text-sm leading-[20px]">
                Rate
              </span>
              <span className="font-inter text-[#38B9FF] font-semibold text-sm leading-[20px] flex items-center gap-1">
                1 {sellToken.symbol} ≈{" "}
                {exchangeRate > 0
                  ? toPlainString(
                      exchangeRate >= 1
                        ? exchangeRate.toFixed(4)
                        : exchangeRate.toPrecision(4),
                    )
                  : "0.00"}{" "}
                {buyToken.symbol}
              </span>
            </div>

            {activeTab === "limit" ? (
              <div className="w-full flex flex-col border-t border-white/5 pt-2">
                <button
                  onClick={() => setIsLimitSummaryOpen(!isLimitSummaryOpen)}
                  className="w-full flex items-center justify-between text-sm text-white hover:opacity-90 cursor-pointer"
                >
                  <span className="font-geist font-normal text-sm leading-[16px]">
                    Limit Summary
                  </span>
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
                      <span className="font-inter">Order Type</span>
                      <span className="font-inter text-white">
                        {limitOrderType} (Gasless EIP-712)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-inter">
                        {limitTargetMode === "marketCap"
                          ? `Market Cap (${targetToken.symbol})`
                          : `Order Price (${targetToken.symbol})`}
                      </span>
                      <span className="font-inter text-white">
                        {limitTargetMode === "marketCap"
                          ? formatMarketCap(
                              parseFloat(limitPrice) || targetTokenMarketCap,
                            )
                          : `$${formatMarketPrice(
                              parseFloat(limitPrice) ||
                                targetTokenLivePrice ||
                                exchangeRate,
                            )}`}
                      </span>
                    </div>
                    {addSL && stopLossPrice && (
                      <div className="flex justify-between text-red-300">
                        <span className="font-inter">Stop Loss Trigger</span>
                        <span className="font-inter">
                          {stopLossPrice} {buyToken.symbol}
                        </span>
                      </div>
                    )}
                    {addTP && takeProfitPrice && (
                      <div className="flex justify-between text-emerald-300">
                        <span className="font-inter">Take Profit Trigger</span>
                        <span className="font-inter">
                          {takeProfitPrice} {buyToken.symbol}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="font-inter">Expires</span>
                      <span className="font-inter text-white">
                        {expiry} {Number(expiry) === 1 ? "day" : "days"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-inter">Network Gas</span>
                      <span className="font-inter text-[#00C950] font-bold">
                        $0.00 (Gasless)
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="w-full flex items-center justify-between border-t border-white/5 pt-2 text-sm">
                  <span className="font-inter text-[#C3C5D9] font-normal leading-5">
                    Route
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-white">
                    {routePath.length > 0 ? (
                      routePath.map((sym, i) => (
                        <React.Fragment key={i}>
                          <span className="font-geist font-normal leading-4">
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
                        <span className="font-geist font-normal leading-4">
                          {sellToken.symbol}
                        </span>
                        <span className="text-[#C3C5D9] text-[10px]">&gt;</span>
                        <span className="font-geist font-normal leading-4">
                          {buyToken.symbol}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Price Impact Indicator */}
                {priceImpact > 0.05 && (
                  <div className="w-full flex items-center justify-between text-sm">
                    <span className="font-inter text-[#C3C5D9] font-normal leading-5">
                      Price Impact
                    </span>
                    <span
                      className={`font-inter text-xs font-semibold ${
                        priceImpact > 5
                          ? "text-red-400"
                          : priceImpact > 3
                            ? "text-amber-400"
                            : "text-[#00C950]"
                      }`}
                    >
                      {priceImpact < 0.01
                        ? "<0.01%"
                        : `${priceImpact.toFixed(2)}%`}
                    </span>
                  </div>
                )}

                {/* Minimum Received after slippage */}
                {minimumReceived && (
                  <div className="w-full flex items-center justify-between text-sm">
                    <span className="font-inter text-[#C3C5D9] font-normal leading-5">
                      Minimum Received
                    </span>
                    <span className="font-inter text-xs font-semibold text-white">
                      {minimumReceived} {buyToken.symbol}
                    </span>
                  </div>
                )}

                <div className="w-full flex items-center justify-between text-sm">
                  <span className="font-inter text-[#C3C5D9] font-normal leading-5">
                    Network Fee
                  </span>
                  <div className="flex items-center gap-1 font-inter text-xs text-white leading-4">
                    <span className="font-normal">&lt; $0.01</span>
                    <span className="text-[#B5C4FF]">⚡</span>
                  </div>
                </div>

                <div className="w-full flex items-center justify-between text-sm">
                  <span className="font-inter text-[#C3C5D9] font-normal leading-5">
                    Platform Fee
                    {platformFee ? ` (${platformFee.bps / 100}%)` : ""}
                  </span>
                  <span className="font-inter text-sm font-semibold text-white leading-5">
                    {platformFeeDisplay ?? "—"}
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
          slippage={userSlippage}
          onSlippageChange={(val) => setUserSlippage(val)}
          isAuto={isAutoSlippage}
          onIsAutoChange={(val) => setIsAutoSlippage(val)}
          deadlineMinutes={deadlineMinutes}
          onDeadlineChange={(val) => setDeadlineMinutes(val)}
        />

        {/* Transaction Lifecycle Feedback Modal (disabled screen-covering popup per client feedback 1) */}
        <TransactionLifecycleModal
          isOpen={false}
          onClose={() => {
            setTxModalStatus("idle");
          }}
          status={txModalStatus}
          txHash={txHash}
          errorMessage={txErrorMessage}
          actionTitle={
            activeTab === "limit"
              ? "Limit Order"
              : needsApproval
                ? `Approve ${sellToken.symbol}`
                : "Token Swap"
          }
          sellAmount={sellAmount}
          sellSymbol={sellToken.symbol}
          buyAmount={estimatedReceive}
          buySymbol={buyToken.symbol}
          onRetry={needsApproval ? handleApprove : handleAction}
          onIncreaseSlippageRetry={
            activeTab === "limit" ? undefined : handleIncreaseSlippageRetry
          }
        />

        {/* Unverified / GoPlus Security Token Warning Modal */}
        <TokenWarningModal
          isOpen={Boolean(warningToken)}
          onClose={() => setWarningToken(null)}
          onConfirm={handleConfirmWarningToken}
          token={warningToken}
          reason={warningReason}
          risks={warningRisks}
        />

        {/* Chart & History Action Toggles */}
        <div className="w-full flex items-center gap-[9px] justify-start px-1 mt-1">
          <button
            onClick={() =>
              setActiveView(activeView === "chart" ? null : "chart")
            }
            className={`h-[29px] flex items-center gap-1.5 px-[10px] py-[7px] rounded-[900px] font-inter font-medium text-[14px] leading-[28px] tracking-[-0.45px] transition-all cursor-pointer ${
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
            className={`h-[29px] flex items-center gap-1.5 px-[10px] py-[7px] rounded-[900px] font-inter font-medium text-[14px] leading-[28px] tracking-[-0.45px] transition-all cursor-pointer ${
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

        {/* History Table (Swap History or Limit Orders) */}
        {activeView === "history" && (
          <div className="w-full mt-2">
            {activeTab === "swap" ? (
              <SwapHistoryTable onClose={() => setActiveView(null)} />
            ) : (
              <LimitOrdersTable onClose={() => setActiveView(null)} />
            )}
          </div>
        )}

        {/* 4. Token Price Cards (BNB & USDC) */}
        <div className="w-full grid grid-cols-2 gap-[10px] mt-1">
          {/* BNB Card */}
          <div className="w-full h-[108px] bg-[#004A7C] rounded-[11px] p-3 flex flex-col justify-between relative overflow-hidden">
            <div className="flex items-center justify-between w-full z-10">
              <div className="flex items-center gap-2">
                <div className="w-[27px] h-[27px] rounded-full overflow-hidden flex items-center justify-center shrink-0">
                  <BNBSvg className="w-[27px] h-[27px] rounded-full" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1">
                    <span className="font-inter text-[14px] font-bold text-white leading-tight tracking-[-0.45px]">
                      BNB
                    </span>
                    <VerifiedBadge size="sm" />
                  </div>
                  <span className="font-inter text-[9px] text-[#C3C5D9] font-medium leading-tight">
                    {formatWalletAddress(TOKEN_LIST[0].address)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className="font-inter text-[14px] font-medium text-white leading-tight tracking-[-0.45px]">
                  $
                  {bnbSparkline.priceUSD > 0
                    ? bnbSparkline.priceUSD.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : Math.round(effectiveBnbPrice)}
                </span>
                <span
                  className={`font-inter text-[9px] font-medium leading-tight ${
                    bnbSparkline.isPositive
                      ? "text-[#67C94D]"
                      : "text-[#FF4B4B]"
                  }`}
                >
                  {bnbSparkline.isPositive ? "+" : ""}
                  {bnbSparkline.change24h.toFixed(2)}%
                </span>
              </div>
            </div>

            {/* Sparkline Graph */}
            <div className="w-full h-8 z-10 mt-auto block">
              <svg
                className="w-full h-full"
                viewBox="0 0 180 36"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d={bnbSparkline.svgPath}
                  stroke={bnbSparkline.isPositive ? "#67C94D" : "#FF4B4B"}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
            </div>
          </div>

          {/* USDC / Alt Token Card */}
          <div className="w-full h-[108px] bg-[#004A7C] rounded-[11px] p-3 flex flex-col justify-between relative overflow-hidden">
            <div className="flex items-center justify-between w-full z-10">
              <div className="flex items-center gap-2">
                <div className="w-[27px] h-[27px] rounded-full overflow-hidden flex items-center justify-center shrink-0">
                  <USDCSvg className="w-[27px] h-[27px] rounded-full" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1">
                    <span className="font-inter text-[14px] font-bold text-white leading-tight tracking-[-0.45px]">
                      USDC
                    </span>
                    <VerifiedBadge size="sm" />
                  </div>
                  <span className="font-inter text-[9px] text-[#C3C5D9] font-medium leading-tight">
                    {formatWalletAddress(
                      TOKEN_LIST[3]?.address || TOKEN_LIST[2].address,
                    )}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className="font-inter text-[14px] font-medium text-white leading-tight tracking-[-0.45px]">
                  $
                  {usdcSparkline.priceUSD > 0
                    ? usdcSparkline.priceUSD.toFixed(2)
                    : "1.00"}
                </span>
                <span
                  className={`font-inter text-[9px] font-medium leading-tight ${
                    usdcSparkline.isPositive
                      ? "text-[#67C94D]"
                      : "text-[#FF4B4B]"
                  }`}
                >
                  {usdcSparkline.isPositive ? "+" : ""}
                  {usdcSparkline.change24h.toFixed(2)}%
                </span>
              </div>
            </div>

            {/* Sparkline Graph */}
            <div className="w-full h-8 z-10 mt-auto block">
              <svg
                className="w-full h-full"
                viewBox="0 0 180 36"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d={usdcSparkline.svgPath}
                  stroke={usdcSparkline.isPositive ? "#67C94D" : "#FF4B4B"}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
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
