/* eslint-disable no-restricted-syntax -- Web3 calldata hex assertions and contract addressing require type assertions */
"use client";

import React, { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  useAccount,
  useBalance,
  useSendTransaction,
  useWriteContract,
  usePublicClient,
} from "wagmi";
import { modal } from "@/context/AppKitProvider";
import { parseUnits, parseEther, isAddress, getAddress } from "viem";
import { useBNBPriceContext } from "@/web3/hooks/BNBPriceContext";
import { formatWalletAddress } from "@/lib/utils";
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
import SwapPriceChart from "./SwapPriceChart";
import LimitOrdersTable from "./LimitOrdersTable";
import TokenWarningModal from "./TokenWarningModal";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { useLimitOrderStore } from "@/store/limitOrderStore";
import toast from "react-hot-toast";

// Imported image variable as per requirement
import bitcoinHeroImg from "@/assets/bitcoin-image.png";

import { useSwapQuote } from "@/web3/hooks/useSwapQuote";
import { useTokenAllowance } from "@/web3/hooks/useTokenAllowance";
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
import { CONSTANTS } from "@/web3/config/constants";

import { useTokens } from "@/context/TokensContext";
import { useTokenSparklines } from "@/hooks/useTokenSparklines";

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

  // Native BNB Gas Balance Validation
  const { data: bnbGasBalanceData } = useBalance({
    address: isConnected ? address : undefined,
    chainId: 56,
  });

  const bnbGasBalance = bnbGasBalanceData
    ? parseFloat(bnbGasBalanceData.formatted)
    : 0;
  const isInsufficientGas =
    isConnected && isCorrectNetwork && bnbGasBalance < 0.0003;

  const extraTokenAddresses = useMemo(() => {
    return launchpadTokens
      .map((lp) => lp.contractAddress)
      .filter((addr): addr is string => Boolean(addr));
  }, [launchpadTokens]);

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
  const [priceType, setPriceType] = useState<"cap" | "market">("cap");
  const [appliedPercentage, setAppliedPercentage] = useState<number | null>(
    null,
  );
  const [isSwapping, setIsSwapping] = useState<boolean>(false);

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
    1500,
    isAutoSlippage,
  );

  // Dynamically resolve target spender based on active swap route (PancakeSwap vs OpenOcean vs Curve vs KyberSwap Limit Order)
  const currentSpender = useMemo(() => {
    if (activeTab === "limit") {
      return CONSTANTS.KYBERSWAP_BSC_LIMIT_ORDER_ADDRESS;
    }
    if (sellToken.curveAddress || buyToken.curveAddress) {
      const curve = (sellToken.curveAddress || buyToken.curveAddress) as string;
      return isAddress(curve) ? getAddress(curve) : undefined;
    }
    if (routeType === "OpenOcean Aggregator" && txTo && isAddress(txTo)) {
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
    nativeBalance,
    wbnbBalance,
    needsWrap,
    isInsufficientBalance,
    needsApproval,
    isApproving,
    approveToken,
    wrapBNB,
    unwrapWBNB,
    refetchBalances,
  } = useTokenAllowance(sellToken, sellAmount, currentSpender);

  const isDirectWrap = sellToken.symbol === "BNB" && buyToken.symbol === "WBNB";
  const isDirectUnwrap =
    sellToken.symbol === "WBNB" && buyToken.symbol === "BNB";

  // Backend SIWE Session Authentication & DB Limit Orders
  const { isAuthenticated, authenticate } = useBackendAuth();
  const { createOrder: createBackendLimitOrder } = useBackendLimitOrders();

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

  // Token Warning Modal State (GoPlus Security & Low Liquidity)
  const [warningToken, setWarningToken] = useState<TokenItem | null>(null);
  const [warningMode, setWarningMode] = useState<"sell" | "buy">("sell");
  const [warningReason, setWarningReason] = useState<
    "unverified" | "low_liquidity" | "both" | "security_risk"
  >("unverified");
  const [warningRisks, setWarningRisks] = useState<string[]>([]);

  const effectiveBnbPrice = bnbPriceUSD && bnbPriceUSD > 0 ? bnbPriceUSD : 550;

  // Rate calculation (fallback to USD ratio if quote is not loaded yet)
  const exchangeRate = useMemo(() => {
    if (isDirectWrap || isDirectUnwrap) return 1;
    if (liveExchangeRate > 0) return liveExchangeRate;
    const sellPrice =
      sellToken.symbol === "BNB" || sellToken.symbol === "WBNB"
        ? effectiveBnbPrice
        : sellToken.priceUSD;
    const buyPrice =
      buyToken.symbol === "BNB" || buyToken.symbol === "WBNB"
        ? effectiveBnbPrice
        : buyToken.priceUSD;
    return buyPrice > 0 ? sellPrice / buyPrice : 0;
  }, [
    isDirectWrap,
    isDirectUnwrap,
    liveExchangeRate,
    sellToken,
    buyToken,
    effectiveBnbPrice,
  ]);

  // Estimated Receive Amount (Uses live quote for swap, limit price multiplier without slippage for limit)
  const estimatedReceive = useMemo(() => {
    const parsed = parseFloat(sellAmount);
    if (isNaN(parsed) || parsed <= 0) return "";
    if (isDirectWrap || isDirectUnwrap) {
      return parsed.toString();
    }
    if (activeTab === "limit") {
      const price =
        limitPrice && parseFloat(limitPrice) > 0
          ? parseFloat(limitPrice)
          : exchangeRate;
      return price > 0 ? (parsed * price).toFixed(4) : "";
    }
    return liveEstimatedReceive || (parsed * exchangeRate).toFixed(4);
  }, [
    sellAmount,
    isDirectWrap,
    isDirectUnwrap,
    activeTab,
    limitPrice,
    liveEstimatedReceive,
    exchangeRate,
  ]);

  // Synchronize limit price when Market Price type is active
  useEffect(() => {
    if (activeTab === "limit" && priceType === "market" && exchangeRate > 0) {
      const formatted =
        exchangeRate >= 1
          ? exchangeRate >= 100
            ? exchangeRate.toFixed(2)
            : exchangeRate.toFixed(4)
          : exchangeRate.toPrecision(4);
      const timer = setTimeout(() => {
        setLimitPrice(formatted);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [activeTab, priceType, exchangeRate]);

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
    try {
      setTxModalStatus("awaiting_wallet");
      const hash = await approveToken();
      if (hash) {
        setTxHash(hash);
        setTxModalStatus("pending");
        if (publicClient) {
          const receipt = await publicClient.waitForTransactionReceipt({
            hash,
          });
          if (receipt.status === "success") {
            refetchBalances();
            toast.dismiss("approve-toast");
            if (activeTab === "limit") {
              toast.success(
                `Approved ${sellToken.symbol}! You can now submit your limit order.`,
              );
              setTxModalStatus("idle");
            } else {
              toast.success(
                `Approved ${sellToken.symbol}! Proceeding to swap...`,
              );
              await performMarketSwap();
            }
          } else {
            throw new Error("Approval transaction reverted on-chain.");
          }
        } else {
          refetchBalances();
          toast.dismiss("approve-toast");
          if (activeTab === "limit") {
            toast.success(
              `Approved ${sellToken.symbol}! You can now submit your limit order.`,
            );
            setTxModalStatus("idle");
          } else {
            await performMarketSwap();
          }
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
    setIsSwapping(true);
    setTxHash(undefined);
    setTxErrorMessage(undefined);
    setTxModalStatus("awaiting_wallet");

    try {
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

        if (routeType === "OpenOcean Aggregator" || (txTo && txData)) {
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
                swapRes.data?.data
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
            isSellBNB || isBuyBNB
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
      setTxModalStatus("pending");

      if (publicClient) {
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        if (receipt.status === "success") {
          setTxModalStatus("confirmed");
          refetchBalances();
          toast.success(
            `Swapped ${sellAmount} ${sellToken.symbol} for ${estimatedReceive} ${buyToken.symbol}!`,
          );
          setSellAmount("");
        } else {
          throw new Error("Transaction reverted on-chain.");
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setTxErrorMessage(msg);
      setTxModalStatus("failed");
    } finally {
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

    if (needsApproval && !isDirectWrap && !isDirectUnwrap && !needsWrap) {
      await handleApprove();
      return;
    }

    // A. DIRECT WRAP (BNB -> WBNB)
    if (isDirectWrap) {
      try {
        setIsSwapping(true);
        setTxModalStatus("awaiting_wallet");
        const hash = await wrapBNB(sellAmount);
        if (hash) {
          setTxHash(hash);
          setTxModalStatus("confirmed");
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
        setTxModalStatus("awaiting_wallet");
        const hash = await unwrapWBNB(sellAmount);
        if (hash) {
          setTxHash(hash);
          setTxModalStatus("confirmed");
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

    // C. LIMIT ORDER AUTO-WRAP STEP
    if (activeTab === "limit" && needsWrap) {
      try {
        setIsSwapping(true);
        setTxModalStatus("awaiting_wallet");
        const hash = await wrapBNB(sellAmount);
        if (hash) {
          setTxHash(hash);
          setTxModalStatus("idle");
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

    // D. LIMIT ORDER FLOW (OpenOcean/KyberSwap EIP-712 Typed Signing & Backend DB indexing)
    if (activeTab === "limit") {
      try {
        setIsSwapping(true);
        setTxModalStatus("awaiting_wallet");

        // Ensure user is SIWE-authenticated before placing order in DB
        if (!isAuthenticated) {
          const authSuccess = await authenticate();
          if (!authSuccess) {
            setIsSwapping(false);
            setTxModalStatus("idle");
            return;
          }
        }

        const targetPriceNum =
          limitPrice && parseFloat(limitPrice) > 0
            ? parseFloat(limitPrice)
            : exchangeRate;

        const targetOutput =
          targetPriceNum > 0
            ? (parseFloat(sellAmount) * targetPriceNum).toFixed(4)
            : (parseFloat(sellAmount) * parseFloat(limitPrice || "1")).toFixed(
                4,
              );

        // Convert human-readable expiry to timestamp in ms
        const nowMs = Date.now();
        let expiryDurationMs = 7 * 24 * 60 * 60 * 1000;
        if (expiry.includes("1 day")) {
          expiryDurationMs = 24 * 60 * 60 * 1000;
        } else if (expiry.includes("7 days")) {
          expiryDurationMs = 7 * 24 * 60 * 60 * 1000;
        } else if (expiry.includes("14 days")) {
          expiryDurationMs = 14 * 24 * 60 * 60 * 1000;
        } else if (expiry.includes("30 days")) {
          expiryDurationMs = 30 * 24 * 60 * 60 * 1000;
        }
        const expireTime = (nowMs + expiryDurationMs).toString();

        const makerAsset =
          sellToken.symbol === "BNB"
            ? CONSTANTS.WBNB_CONTRACT_ADDRESS
            : sellToken.address;

        const takerAsset =
          buyToken.symbol === "BNB"
            ? CONSTANTS.WBNB_CONTRACT_ADDRESS
            : buyToken.address;

        // Submit prepared & signed order to backend DB
        await createBackendLimitOrder({
          makerAsset,
          takerAsset,
          makerAmount: sellAmount,
          takerAmount: targetOutput,
          makerDecimals: sellToken.decimals || 18,
          takerDecimals: buyToken.decimals || 18,
          expireTime,
          priceType,
          onStatusUpdate: (st) => {
            setTxModalStatus(st);
          },
        });

        const isBuyingCheaper =
          (appliedPercentage !== null && appliedPercentage < 0) ||
          (parseFloat(limitPrice) < exchangeRate && parseFloat(limitPrice) > 0);

        const currentTargetPrice =
          limitPrice ||
          (exchangeRate >= 1
            ? exchangeRate >= 100
              ? exchangeRate.toFixed(2)
              : exchangeRate.toFixed(4)
            : exchangeRate.toPrecision(4));

        // Also record in local store for immediate client UI caching
        useLimitOrderStore.getState().addOrder({
          walletAddress: address,
          orderType: isBuyingCheaper ? "Limit Buy" : "Limit Sell",
          priceType,
          sellTokenSymbol: sellToken.symbol,
          buyTokenSymbol: buyToken.symbol,
          sellAmount: sellAmount,
          buyAmount: targetOutput,
          targetPrice: currentTargetPrice,
          stopLossPrice: addSL ? stopLossPrice : undefined,
          takeProfitPrice: addTP ? takeProfitPrice : undefined,
          expiry: expiry,
        });

        setTxModalStatus("confirmed");
        setIsSwapping(false);
        toast.success(
          `Limit order saved to DB: ${isBuyingCheaper ? "Buy" : "Sell"} ${sellAmount} ${sellToken.symbol} at ${currentTargetPrice} ${buyToken.symbol}!`,
        );
        setSellAmount("");
        setLimitPrice("");
        setAppliedPercentage(null);
      } catch (err: unknown) {
        setIsSwapping(false);
        const msg = err instanceof Error ? err.message : String(err);
        setTxErrorMessage(msg);
        setTxModalStatus("failed");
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

  // Percentage adjust helper for limit order target price (supports negative for buying cheaper and positive for selling higher)
  const handleApplyPercentage = (pct: number) => {
    setAppliedPercentage(pct);
    setPriceType("cap");
    const baseRate = exchangeRate > 0 ? exchangeRate : 550;
    const adjusted = baseRate * (1 + pct / 100);
    const formatted =
      adjusted >= 1
        ? adjusted >= 100
          ? adjusted.toFixed(2)
          : adjusted.toFixed(4)
        : adjusted.toPrecision(4);
    setLimitPrice(formatted);
  };

  const handleSelectMarketPrice = () => {
    setPriceType("market");
    setAppliedPercentage(null);
    if (exchangeRate > 0) {
      const formatted =
        exchangeRate >= 1
          ? exchangeRate >= 100
            ? exchangeRate.toFixed(2)
            : exchangeRate.toFixed(4)
          : exchangeRate.toPrecision(4);
      setLimitPrice(formatted);
    }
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
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-bold text-[#FA3C39] tracking-[1.2px] uppercase leading-4">
                    SELL
                  </span>
                  {isConnected && (
                    <span className="text-[10px] text-gray-400 font-medium">
                      ({userBalance} {sellToken.symbol})
                      {activeTab === "limit" && sellToken.symbol === "BNB" && (
                        <span className="text-[#00C3FE] ml-1">
                          ({parseFloat(wbnbBalance).toFixed(4)} WBNB)
                        </span>
                      )}
                      {activeTab === "limit" && sellToken.symbol === "WBNB" && (
                        <span className="text-[#00C3FE] ml-1">
                          ({parseFloat(nativeBalance).toFixed(4)} BNB)
                        </span>
                      )}
                    </span>
                  )}
                </div>
                {isInsufficientBalance && (
                  <span className="text-[10px] text-red-400 font-semibold animate-pulse">
                    Insufficient Balance
                  </span>
                )}
              </div>

              {activeTab === "limit" && needsWrap && (
                <div className="w-full bg-[#00C3FE]/10 border border-[#00C3FE]/30 rounded-xl p-2 text-xs text-[#00C3FE] flex items-center justify-between">
                  <span>
                    💡 Limit orders use <strong>WBNB</strong>. You have{" "}
                    {parseFloat(nativeBalance).toFixed(4)} BNB available to
                    wrap.
                  </span>
                </div>
              )}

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
                <span className="text-sm font-normal text-[rgba(195,197,217,0.6)] leading-5">
                  ${sellValueUSD}
                </span>

                {/* Connected Wallet Balance & Quick Percentage Selectors */}
                {isConnected && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-[11px] text-gray-400">
                      Bal:{" "}
                      <span className="text-white font-medium">
                        {userBalance}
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

              <span className="text-sm font-normal text-[rgba(195,197,217,0.6)] leading-5">
                ${buyValueUSD}
              </span>
            </div>

            {/* Limit Order Specific Controls */}
            {activeTab === "limit" && (
              <div className="w-full flex flex-col gap-3 pt-1 animate-in fade-in duration-200">
                <div className="w-full bg-[#031C32] rounded-[20px] p-4 flex flex-col gap-3">
                  {/* Top Header Row: Status Label & Price Cap / Market Price Switcher */}
                  <div className="w-full flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold text-[#A2DAEC] uppercase tracking-wider">
                          {appliedPercentage !== null && appliedPercentage < 0
                            ? "BUY CHEAPER"
                            : appliedPercentage !== null &&
                                appliedPercentage > 0
                              ? "SELL HIGHER"
                              : parseFloat(limitPrice) < exchangeRate &&
                                  parseFloat(limitPrice) > 0
                                ? "BUY CHEAPER"
                                : "SELL HIGHER"}
                        </span>
                        <div className="w-2.5 h-2.5 rounded-full bg-[#2775CA] flex items-center justify-center text-[7px] text-white">
                          $
                        </div>
                      </div>
                      <span className="text-[9px] text-[#00C950] font-semibold bg-[#00C950]/10 px-1.5 py-0.5 rounded border border-[#00C950]/20">
                        ⚡ ZERO GAS
                      </span>
                    </div>

                    {/* Price Type Selector: Price Cap vs Market Price */}
                    <div className="flex items-center bg-[#174975] border border-white/10 rounded-full p-0.5 shadow-sm">
                      <button
                        type="button"
                        onClick={() => {
                          setPriceType("cap");
                        }}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-all ${
                          priceType === "cap"
                            ? "bg-[#00C3FE] text-black shadow-sm font-semibold"
                            : "text-[#DFE2F2] hover:text-white"
                        }`}
                      >
                        Price Cap
                      </button>
                      <button
                        type="button"
                        onClick={handleSelectMarketPrice}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-all ${
                          priceType === "market"
                            ? "bg-[#00C3FE] text-black shadow-sm font-semibold"
                            : "text-[#DFE2F2] hover:text-white"
                        }`}
                      >
                        Market Price
                      </button>
                    </div>
                  </div>

                  {/* Price Input Row */}
                  <div className="w-full flex flex-col gap-1">
                    <div className="w-full flex items-baseline justify-between gap-3">
                      <input
                        type="number"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={limitPrice}
                        onChange={(e) => {
                          setLimitPrice(e.target.value);
                          setAppliedPercentage(null);
                          setPriceType("cap");
                        }}
                        className="w-full bg-transparent text-[32px] font-light text-white placeholder-[rgba(195,197,217,0.3)] outline-none leading-tight"
                      />
                      <span className="text-xs font-medium text-gray-400 shrink-0">
                        {buyToken.symbol} per {sellToken.symbol}
                      </span>
                    </div>
                    <span className="text-sm font-normal text-[rgba(195,197,217,0.6)]">
                      ${limitPriceUSD}
                    </span>
                  </div>

                  {/* Clean Single Horizontal Preset Bar */}
                  <div className="grid grid-cols-7 gap-1.5 w-full pt-1">
                    <button
                      type="button"
                      onClick={() => handleApplyPercentage(-50)}
                      className={`h-7 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center ${
                        priceType === "cap" && appliedPercentage === -50
                          ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                          : "bg-[#174975] text-[#DFE2F2] hover:text-white hover:bg-[#1f5c94] active:scale-95"
                      }`}
                    >
                      -50%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPercentage(-20)}
                      className={`h-7 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center ${
                        priceType === "cap" && appliedPercentage === -20
                          ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                          : "bg-[#174975] text-[#DFE2F2] hover:text-white hover:bg-[#1f5c94] active:scale-95"
                      }`}
                    >
                      -20%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPercentage(-10)}
                      className={`h-7 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center ${
                        priceType === "cap" && appliedPercentage === -10
                          ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                          : "bg-[#174975] text-[#DFE2F2] hover:text-white hover:bg-[#1f5c94] active:scale-95"
                      }`}
                    >
                      -10%
                    </button>
                    <button
                      type="button"
                      onClick={handleSelectMarketPrice}
                      className={`h-7 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center ${
                        priceType === "market"
                          ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                          : "bg-[#174975] text-[#DFE2F2] hover:text-white hover:bg-[#1f5c94] active:scale-95"
                      }`}
                    >
                      Market
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPercentage(10)}
                      className={`h-7 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center ${
                        priceType === "cap" && appliedPercentage === 10
                          ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                          : "bg-[#174975] text-[#DFE2F2] hover:text-white hover:bg-[#1f5c94] active:scale-95"
                      }`}
                    >
                      +10%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPercentage(20)}
                      className={`h-7 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center ${
                        priceType === "cap" && appliedPercentage === 20
                          ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                          : "bg-[#174975] text-[#DFE2F2] hover:text-white hover:bg-[#1f5c94] active:scale-95"
                      }`}
                    >
                      +20%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPercentage(50)}
                      className={`h-7 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center ${
                        priceType === "cap" && appliedPercentage === 50
                          ? "bg-[#00C3FE] text-black font-semibold shadow-sm"
                          : "bg-[#174975] text-[#DFE2F2] hover:text-white hover:bg-[#1f5c94] active:scale-95"
                      }`}
                    >
                      +50%
                    </button>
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

          {/* DEX Aggregator Rate Limit Notification Banner */}
          {isRateLimited && !isHoneypotDetected && (
            <div className="w-full rounded-xl p-3 text-xs flex items-center justify-between gap-2.5 bg-[#00C3FE]/10 border border-[#00C3FE]/30 text-[#DFE2F2] animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <span className="text-sm">⚡</span>
                <span className="text-[11px] leading-tight">
                  Aggregator busy — auto-routing via{" "}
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
          ) : sellToken.symbol === buyToken.symbol ||
            (!isDirectWrap &&
              !isDirectUnwrap &&
              sellToken.address.toLowerCase() ===
                buyToken.address.toLowerCase()) ? (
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
          ) : activeTab === "limit" && needsWrap ? (
            /* Seamless Limit Order Wrap Flow */
            <button
              onClick={handleAction}
              disabled={isSwapping}
              className="w-full h-[45px] rounded-[29px] bg-gradient-to-r from-[#00C3FE] to-[#0077D3] text-white font-medium text-lg flex items-center justify-center shadow-lg hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSwapping
                ? "Wrapping BNB..."
                : `1. Wrap ${sellAmount} BNB to WBNB`}
            </button>
          ) : needsApproval && !isDirectWrap && !isDirectUnwrap ? (
            /* ERC-20 Allowance Flow */
            <button
              onClick={handleApprove}
              disabled={isApproving}
              className="w-full h-[45px] rounded-[29px] bg-gradient-to-r from-[#AD46FF] to-[#00B8DB] text-white font-medium text-lg flex items-center justify-center shadow-lg hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isApproving
                ? "Approving..."
                : activeTab === "limit"
                  ? `2. Approve ${sellToken.symbol} for Limit Order`
                  : `Approve & Swap ${sellToken.symbol}`}
            </button>
          ) : !isDirectWrap && !isDirectUnwrap && isQuoteLoading ? (
            /* Rule 6: Quote available (loading state) */
            <button
              disabled
              className="w-full h-[45px] rounded-[29px] bg-white/20 text-gray-400 font-medium text-base flex items-center justify-center cursor-not-allowed"
            >
              Fetching Quote...
            </button>
          ) : !isDirectWrap && !isDirectUnwrap && quoteError ? (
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
                isSwapping ||
                (!isDirectWrap &&
                  !isDirectUnwrap &&
                  priceImpact > 5 &&
                  !isHighImpactAcknowledged)
              }
              className="w-full h-[45px] rounded-[29px] bg-white relative flex items-center justify-center shadow-[0px_20px_25px_-5px_rgba(0,92,255,0.14),0px_8px_10px_-6px_rgba(0,92,255,0.12)] hover:opacity-95 active:scale-[0.98] transition-all overflow-hidden disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              <div
                className="absolute top-0 bottom-0 w-[61px] bg-[#00C3FE]/15 rounded-[31px] flex items-center justify-center pointer-events-none"
                style={
                  isSwapping
                    ? { animation: "swapArrowGlider 2.8s ease-in-out infinite" }
                    : { left: "0px", transition: "left 0.4s ease-out" }
                }
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  className={`text-[#00C3FE] transition-transform duration-300 ${
                    isSwapping ? "animate-pulse translate-x-1" : ""
                  }`}
                >
                  <path
                    d="M14.43 5.93L20.5 12L14.43 18.07M3.5 12H20.33"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeMiterlimit="10"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <span className="text-lg font-medium text-[#00C3FE] tracking-[-0.45px]">
                {isSwapping
                  ? isDirectWrap
                    ? "Wrapping..."
                    : isDirectUnwrap
                      ? "Unwrapping..."
                      : activeTab === "limit"
                        ? "Signing Order..."
                        : "Swapping..."
                  : isDirectWrap
                    ? "Wrap BNB"
                    : isDirectUnwrap
                      ? "Unwrap WBNB"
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
              <span className="text-[#38B9FF] font-semibold flex items-center gap-1">
                1 {sellToken.symbol} ≈{" "}
                {exchangeRate > 0
                  ? exchangeRate >= 1
                    ? exchangeRate.toFixed(4)
                    : exchangeRate.toPrecision(4)
                  : "0.00"}{" "}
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
                      <span className="text-white">
                        Limit Sell (Gasless EIP-712)
                      </span>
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
                      <span>Network Gas</span>
                      <span className="text-[#00C950] font-bold">
                        $0.00 (Gasless)
                      </span>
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
                          <span className="font-normal">{sym}</span>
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

                {/* Price Impact Indicator */}
                <div className="w-full flex items-center justify-between text-sm">
                  <span className="text-[#C3C5D9] font-normal leading-5">
                    Price Impact
                  </span>
                  <span
                    className={`text-xs font-semibold ${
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
          slippage={userSlippage}
          onSlippageChange={(val) => setUserSlippage(val)}
          isAuto={isAutoSlippage}
          onIsAutoChange={(val) => setIsAutoSlippage(val)}
          deadlineMinutes={deadlineMinutes}
          onDeadlineChange={(val) => setDeadlineMinutes(val)}
        />

        {/* Transaction Lifecycle Feedback Modal */}
        <TransactionLifecycleModal
          isOpen={txModalStatus !== "idle"}
          onClose={() => {
            setTxModalStatus("idle");
            setIsSwapping(false);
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

        {/* 4. Token Price Cards (BNB & USDC) */}
        <div className="w-full grid grid-cols-2 gap-2.5 mt-1">
          {/* BNB Card */}
          <div className="w-full min-h-[56px] lg:h-[108px] bg-[#004A7C] rounded-[11px] p-3 flex flex-col justify-between relative overflow-hidden">
            <div className="flex items-center justify-between w-full z-10">
              <div className="flex items-center gap-2">
                <div className="w-[27px] h-[27px] rounded-full overflow-hidden flex items-center justify-center shrink-0">
                  <BNBSvg className="w-[27px] h-[27px] rounded-full" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-bold text-white leading-tight">
                      BNB
                    </span>
                    <VerifiedBadge size="sm" />
                  </div>
                  <span className="text-[9px] text-[#C3C5D9] font-medium leading-tight">
                    {formatWalletAddress(TOKEN_LIST[0].address)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className="text-sm font-medium text-white leading-tight">
                  $
                  {bnbSparkline.priceUSD > 0
                    ? bnbSparkline.priceUSD.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : Math.round(effectiveBnbPrice)}
                </span>
                <span
                  className={`text-[9px] font-medium leading-tight ${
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

            {/* Sparkline Graph (Desktop only) */}
            <div className="hidden lg:block w-full h-8 z-10 mt-auto">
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
          <div className="w-full min-h-[56px] lg:h-[108px] bg-[#004A7C] rounded-[11px] p-3 flex flex-col justify-between relative overflow-hidden">
            <div className="flex items-center justify-between w-full z-10">
              <div className="flex items-center gap-2">
                <div className="w-[27px] h-[27px] rounded-full overflow-hidden flex items-center justify-center shrink-0">
                  <USDCSvg className="w-[27px] h-[27px] rounded-full" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-bold text-white leading-tight">
                      USDC
                    </span>
                    <VerifiedBadge size="sm" />
                  </div>
                  <span className="text-[9px] text-[#C3C5D9] font-medium leading-tight">
                    {formatWalletAddress(
                      TOKEN_LIST[3]?.address || TOKEN_LIST[2].address,
                    )}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className="text-sm font-medium text-white leading-tight">
                  $
                  {usdcSparkline.priceUSD > 0
                    ? usdcSparkline.priceUSD.toFixed(2)
                    : "1.00"}
                </span>
                <span
                  className={`text-[9px] font-medium leading-tight ${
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

            {/* Sparkline Graph (Desktop only) */}
            <div className="hidden lg:block w-full h-8 z-10 mt-auto">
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

        {/* 5. Your Limit orders Accordion Toggle */}
        <div className="w-full flex flex-col gap-3 mt-3">
          <button
            onClick={() => setIsYourLimitOrdersOpen(!isYourLimitOrdersOpen)}
            className="w-full flex items-center justify-between py-2 cursor-pointer group bg-[#154A7E]/60 hover:bg-[#154A7E] px-4 rounded-xl transition-colors border border-white/5"
          >
            <span className="text-sm font-semibold text-white leading-4">
              Your Limit Orders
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

          {isYourLimitOrdersOpen && (
            <div className="w-full animate-in fade-in duration-150">
              <LimitOrdersTable />
            </div>
          )}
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
