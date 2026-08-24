"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { maxUint256 } from "viem";
import { useState, useEffect, useMemo } from "react";
import { buyToken, sellToken } from "@/lib/api";
import { useAccount, useWalletClient, usePublicClient } from "wagmi";
import { waitForTransactionReceipt } from "@wagmi/core";
import { config } from "@/context/wagmi.config";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { loadChartData } from "@/lib/utils/loadChartData";
import { useChartStore } from "@/store/chartStore";

import { useBNBPriceContext } from "@/web3/hooks/BNBPriceContext";
import { useUser } from "@/context/userContext";
import { useTokenUpdate } from "@/context/TokenUpdateContext";
import { CONSTANTS } from "@/web3/config/constants";

import { useSwapOcicatForBNB } from "@/web3/hooks/pancakeSwap/useSwapOcicatForBNB";
import { useSwapBNBForOcicat } from "@/web3/hooks/pancakeSwap/useSwapBNBForOcicat";
import { useApproveOcicat } from "@/web3/hooks/pancakeSwap/useApproveOcicat";
import {
  toWei,
  fromWei,
  formatNumber,
  formatToTwoDecimalsRoundedUp,
} from "@/lib/utils";
import { useExpectedAmountOut } from "@/web3/hooks/pancakeSwap/useExpectedAmountOut";

import { useSellToken } from "@/web3/hooks/mr-fud/useSellToken";
import { useBuyToken } from "@/web3/hooks/mr-fud/useBuyToken";
import { useApproveToken } from "@/web3/hooks/mr-fud/useApproveToken";
import { useDefaultSlippage } from "@/web3/hooks/mr-fud/useDefaultSlippage";

import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";
import { useRipple } from "@/hooks/useRipple";
import { checkTxStatus } from "@/web3/hooks/mr-fud/checkTransactionStatus";
import { modal } from "@/context/AppKitProvider";
import { getBoughtAmountFromTx } from "@/web3/hooks/mr-fud/useBoughtAmountFromTx";
import { getSoldAmountFromTx } from "@/web3/hooks/mr-fud/getSoldAmountFromTx";

interface BuySellCardProps {
  BNBbalance: number;
  tokenBalance: number;
  tokenName: string;
  tokenPrice: number;
  tokenChain: string;
  tokenCa: string;
  tokenCurve?: string;
  tokenImage: string;
  tokenTicker: string;
  curveAddress?: string;
  referralCode?: string | number | null;
  isGraduated?: boolean;
}

export default function BuySellCard({
  BNBbalance,
  tokenBalance,
  tokenName,
  tokenPrice,
  tokenChain,
  tokenCa,
  tokenImage,
  tokenTicker,
  tokenCurve,
  referralCode,
  curveAddress,
  isGraduated,
}: BuySellCardProps) {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient();

  const ripple = useRipple();
  const setCandles = useChartStore((state) => state.setCandles);
  const { refreshUser } = useUser();
  const { price: bnbPriceUSD } = useBNBPriceContext();
  const { triggerTokenUpdate } = useTokenUpdate();

  // query client
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedSlippage, setSelectedSlippage] = useDefaultSlippage();
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const OcicatTokenCa = CONSTANTS.OCICAT_TOKEN_ADDRESS;
  const WBNB_ADDRESS = CONSTANTS.WBNB_CONTRACT_ADDRESS as `0x${string}`;
  const OCICAT_ADDRESS = CONSTANTS.OCICAT_TOKEN_ADDRESS as `0x${string}`;

  useEffect(() => {
    if (modalOpen && !address) {
      setModalOpen(false);
      setAmount("");
    }
  }, [address, modalOpen]);

  const validReferrer =
    (referralCode as `0x${string}`) &&
    (referralCode as string).startsWith("0x") &&
    (referralCode as string).length === 42
      ? (referralCode as `0x${string}`)
      : ("0x0000000000000000000000000000000000000000" as `0x${string}`);

  const isBuy = tab === "buy";
  const balance = isBuy ? BNBbalance : tokenBalance;

  // PancakeSwap hooks
  const { approve: approveOcicat } = useApproveOcicat();
  const { swap: swapBNBForOcicat } = useSwapBNBForOcicat();
  const { swap: swapOcicatForBNB } = useSwapOcicatForBNB();
  const { expectedAmountOut, fetchExpectedAmountOut } = useExpectedAmountOut();

  // Curve hooks
  const { buy } = useBuyToken(tokenCurve as `0x${string}`);
  const { sell } = useSellToken(tokenCurve as `0x${string}`);
  const { approve: approveToken } = useApproveToken();

  // ----- Helpers -----
  const getSlippagePercent = (slippage: string): number => {
    if (slippage.toLowerCase() === "max") return 99.9;
    const num = parseFloat(slippage.replace("%", "").trim());
    return isNaN(num) || num < 0 ? 1 : Math.min(num, 99);
  };

  // Avoid scientific notation (e.g., 8.7e-8) passed into on-chain conversions
  const safeToDecimalString = (num: number, decimals: number = 18): string => {
    return num.toFixed(decimals);
  };

  // Fallback minAmountOut when router quote is missing/zero
  const calculateMinAmountOutWithFallback = (
    expected: bigint | null,
    slippage: string,
    inputAmount: number,
    tokenPriceUSD: number,
    bnbPriceUSDVal: number,
    isBuyFlow: boolean,
  ): bigint => {
    if (expected && expected > BigInt(0)) {
      const percent = getSlippagePercent(slippage);
      const factor = BigInt(Math.floor(10000 - percent * 100));
      return (expected * factor) / BigInt(10000);
    }

    // Manual estimate using USD prices
    const base = isBuyFlow
      ? (inputAmount * bnbPriceUSDVal) / tokenPriceUSD // BNB -> Token
      : (inputAmount * tokenPriceUSD) / bnbPriceUSDVal; // Token -> BNB

    const afterSlippage = base * (1 - getSlippagePercent(slippage) / 100);
    // OCICAT assumed 6 decimals; BNB 18
    const decimals = isBuyFlow ? 6 : 18;
    return toWei(safeToDecimalString(afterSlippage, decimals), decimals);
  };

  // Read ERC-20 allowance
  const getAllowance = async (
    tokenAddress: `0x${string}`,
    spender: `0x${string}`,
  ): Promise<bigint> => {
    if (!publicClient || !address) return BigInt(0);
    try {
      const allowance = await publicClient.readContract({
        address: tokenAddress,
        abi: [
          {
            name: "allowance",
            type: "function",
            stateMutability: "view",
            inputs: [
              { type: "address", name: "owner" },
              { type: "address", name: "spender" },
            ],
            outputs: [{ type: "uint256", name: "amount" }],
          },
        ],
        functionName: "allowance",
        args: [address, spender],
      });
      return allowance as bigint;
    } catch {
      return BigInt(0);
    }
  };

  // Live quote for PancakeSwap (only for OCICAT)
  useEffect(() => {
    if (!amount || parseFloat(amount) <= 0 || tokenCa !== OcicatTokenCa) return;
    const timer = setTimeout(async () => {
      const path = isBuy
        ? [WBNB_ADDRESS, OCICAT_ADDRESS]
        : [OCICAT_ADDRESS, WBNB_ADDRESS];

      const amtNum = parseFloat(amount);
      const amtStr = safeToDecimalString(amtNum, isBuy ? 18 : 6);
      const amountIn = toWei(amtStr, isBuy ? 18 : 6);

      await fetchExpectedAmountOut({ amountIn, path });
    }, 800);
    return () => clearTimeout(timer);
  }, [
    amount,
    isBuy,
    tokenCa,
    fetchExpectedAmountOut,
    WBNB_ADDRESS,
    OCICAT_ADDRESS,
    OcicatTokenCa,
  ]);

  // Min received display (with fallback for OCICAT)
  const minReceivedDisplay = useMemo((): string => {
    if (!amount || parseFloat(amount) <= 0) return "--";

    if (tokenCa === OcicatTokenCa) {
      const minOut = calculateMinAmountOutWithFallback(
        expectedAmountOut ?? null,
        selectedSlippage,
        parseFloat(amount),
        tokenPrice,
        bnbPriceUSD ?? 0,
        isBuy,
      );
      const displayValue = Number(fromWei(minOut, isBuy ? 6 : 18));
      return `${formatNumber(displayValue)} ${isBuy ? tokenTicker : "BNB"}`;
    }

    if (!bnbPriceUSD || tokenPrice <= 0) return "Calculating...";
    const input = parseFloat(amount);
    const base = isBuy
      ? (input * bnbPriceUSD) / tokenPrice
      : (input * tokenPrice) / bnbPriceUSD;
    const afterSlippage =
      base * (1 - getSlippagePercent(selectedSlippage) / 100);
    return `${formatToTwoDecimalsRoundedUp(afterSlippage)} ${
      isBuy ? tokenTicker : "BNB"
    }`;
  }, [
    amount,
    expectedAmountOut,
    selectedSlippage,
    tokenCa,
    isBuy,
    bnbPriceUSD,
    tokenPrice,
    tokenTicker,
    OcicatTokenCa,
  ]);

  // ----- MAIN TRANSACTION -----
  const handleTransaction = async (e: React.MouseEvent<HTMLButtonElement>) => {
    ripple(e);

    // Comprehensive address validation
    if (
      !address ||
      typeof address === "undefined" ||
      !address.startsWith("0x") ||
      address.length !== 42 ||
      !address.match(/^0x[a-fA-F0-9]{40}$/)
    ) {
      toast.error("Invalid wallet address. Please reconnect your wallet.");
      modal.open();
      return;
    }

    // Double-check address is valid before proceeding
    const validAddress = address as `0x${string}`;
    console.log("Validated address:", validAddress);

    if (isGraduated) {
      const url = `https://dexscreener.com/bsc/${tokenCa}`;

      // Show toast once
      toast.success("Token already graduated. Redirecting to Dex Screener...");

      // Wait 3 seconds, then redirect
      setTimeout(() => {
        window.open(url, "_blank");
      }, 3000);
    } else {
      if (!isConnected || !address || !walletClient) {
        toast.error("Please connect your wallet");
        modal.open();
        return;
      }

      const numAmount = parseFloat(amount);
      if (!amount || isNaN(numAmount) || numAmount <= 0) {
        toast.error("Enter a valid amount");
        return;
      }
      if (numAmount > balance) {
        toast.error(`Insufficient ${isBuy ? "BNB" : tokenTicker} balance`);
        return;
      }

      setLoading(true);

      try {
        // OCICAT - PancakeSwap
        if (tokenCa === OcicatTokenCa) {
          const path: [`0x${string}`, `0x${string}`] = isBuy
            ? [WBNB_ADDRESS, OCICAT_ADDRESS]
            : [OCICAT_ADDRESS, WBNB_ADDRESS];

          const amountInWei = toWei(
            safeToDecimalString(numAmount, isBuy ? 18 : 6),
            isBuy ? 18 : 6,
          );

          // Try to fetch a quote; we will fallback if zero
          await fetchExpectedAmountOut({ amountIn: amountInWei, path });

          const minAmountOut = calculateMinAmountOutWithFallback(
            expectedAmountOut ?? null,
            selectedSlippage,
            numAmount,
            tokenPrice,
            bnbPriceUSD ?? 0,
            isBuy,
          );

          const deadline = Math.floor(Date.now() / 1000) + 1200;

          if (isBuy) {
            await swapBNBForOcicat({
              amountInWei,
              minAmountOut,
              path,
              deadline,
            });
          } else {
            // Check allowance first
            const allowanceBN = await getAllowance(
              OCICAT_ADDRESS,
              CONSTANTS.PANCAKE_SWAP_BSC_V2_ROUTER_ADDRESS as `0x${string}`,
            );

            if (allowanceBN < amountInWei) {
              const approvalTxHash = await approveOcicat({
                amount: maxUint256,
              });
              await waitForTransactionReceipt(config, {
                hash: approvalTxHash as `0x${string}`,
              });
            }

            await swapOcicatForBNB({
              amountIn: amountInWei,
              minAmountOut,
              path,
              deadline,
            });
          }

          toast.success(`${isBuy ? "Bought" : "Sold"} OCICAT`);
          setAmount("");
          await refreshUser();
          // Auto-update all token components after trade
          if (tokenCurve) {
            await triggerTokenUpdate(tokenCa, tokenCurve, tokenPrice);
          }
        }

        // CUSTOM BONDING CURVE
        else {
          if (isBuy) {
            const toastId = toast.loading("Buying...");
            try {
              const bnbAmount = numAmount;
              const bnbPrice = bnbPriceUSD || 900;
              const actualPrice = tokenPrice;

              const estimatedTokens =
                (bnbAmount * bnbPrice) / Number(actualPrice);

              const txHash = await buy({
                bnbAmount,
                minTokensOut: 0,
                referrer: validReferrer,
              });

              const success = await checkTxStatus(
                txHash as `0x${string}`,
                publicClient!,
              );
              if (!success) throw new Error("Transaction reverted");

              const bought = await getBoughtAmountFromTx(
                curveAddress as `0x${string}`,
                txHash as `0x${string}`,
                validAddress,
                publicClient!,
              );
              const boughtFormatted = Number(fromWei(bought!, 18));

              await buyToken({
                txHash: txHash as `0x${string}`,
                wallet: validAddress,
                tokenAddress: tokenCa,
                amountInChainCurrency: bnbAmount,
                amountInToken: boughtFormatted,
                price: actualPrice,
                value: bnbAmount * bnbPrice,
                referredBy:
                  referralCode === "0x0000000000000000000000000000000000000000"
                    ? null
                    : (referralCode as string),
                chain: tokenChain,
              });

              loadChartData(tokenCa, Number(actualPrice), setCandles);
              await queryClient.invalidateQueries();

              toast.success(
                `Bought ${formatNumber(boughtFormatted)} ${tokenTicker}`,
                { id: toastId },
              );

              setAmount("");
              await refreshUser();

              // Auto-update all token components after trade
              if (tokenCurve) {
                await triggerTokenUpdate(tokenCa, tokenCurve, actualPrice);
              }
            } catch (error) {
              const msg = error instanceof Error ? error.message : "Buy failed";
              toast.error(msg, { id: toastId });
            }
          } else {
            const toastId = toast.loading("Selling...");
            try {
              const tokenAmount = numAmount;
              const bnbPrice = bnbPriceUSD || 900;
              const actualPrice = tokenPrice;

              // Use cached prices
              const validBnbPrice = bnbPrice;
              const validTokenPrice = actualPrice;

              // Calculate expected and min BNB as strings with fixed decimals
              const tokenAmountHuman = parseFloat(amount) || 0;

              const expectedBNB =
                (tokenAmountHuman * validTokenPrice) / validBnbPrice;

              // Force plain decimal string, no scientific notation
              const expectedBNBStr = expectedBNB.toFixed(18);
              const slippageFactor =
                1 - getSlippagePercent(selectedSlippage) / 100;
              const minBNBStr = (0).toFixed(18);

              // Now convert safely to bigint
              const minEthOutWei = toWei(minBNBStr, 18);

              // Check allowance first (safe conversion to wei)
              const allowanceBN = await getAllowance(
                tokenCa as `0x${string}`,
                curveAddress as `0x${string}`,
              );

              const tokenAmtWei = toWei(
                safeToDecimalString(tokenAmount, 18),
                18,
              );
              if (tokenAmtWei === BigInt(0)) {
                toast.error("Amount too small (dust) - cannot sell");
                setLoading(false);
                return;
              }
              if (allowanceBN < tokenAmtWei) {
                const approvalTxHash = await approveToken({
                  tokenAddress: tokenCa as `0x${string}`,
                  spender: curveAddress as `0x${string}`,
                  amount: maxUint256,
                });
                await waitForTransactionReceipt(config, {
                  hash: approvalTxHash as `0x${string}`,
                });
              }

              const tokenAmountStr = safeToDecimalString(tokenAmount, 18);
              // Or better: use the string from input directly when possible
              const tokenAmountWei = toWei(tokenAmountStr, 18);

              const txHash = await sell({
                tokenAmountIn: tokenAmountWei, // pass bigint, not number
                minEthOut: BigInt(0),
              });

              if (!publicClient) {
                toast.error(
                  "Error: no public client available. Please reconnect wallet",
                );
                return;
              }

              const success = await checkTxStatus(
                txHash as `0x${string}`,
                publicClient,
              );
              if (!success) throw new Error("Transaction reverted");

              // Get actual BNB amount received from on-chain transaction
              const actualBnbWei = await getSoldAmountFromTx(
                curveAddress as `0x${string}`,
                txHash as `0x${string}`,
                validAddress,
                publicClient!,
              );

              if (!actualBnbWei) {
                throw new Error(
                  "Failed to get actual BNB amount from transaction",
                );
              }

              const actualBnb = Number(fromWei(actualBnbWei, 18));

              console.log(" On-chain vs Calculated BNB:", {
                actualBnb,
                calculatedBnb: expectedBNB,
                difference: actualBnb - expectedBNB,
              });

              console.log(" Calling sellToken API with data:", {
                txHash: txHash as `0x${string}`,
                wallet: validAddress,
                tokenAddress: tokenCa,
                amountInChainCurrency: actualBnb, // Use actual BNB from transaction
                amountInToken: tokenAmount,
                price: validTokenPrice,
                value: actualBnb * validBnbPrice,
                chain: tokenChain,
              });

              const sellResult = await sellToken({
                txHash: txHash as `0x${string}`,
                wallet: validAddress,
                tokenAddress: tokenCa,
                amountInChainCurrency: actualBnb, // Use actual BNB from transaction
                amountInToken: tokenAmount,
                price: validTokenPrice,
                value: actualBnb * validBnbPrice,
                chain: tokenChain,
              });

              console.log(" sellToken API response:", sellResult);

              if (!sellResult?.success) {
                console.error(" Backend sync failed:", sellResult?.error);
                console.error("❌ Backend sync failed:", sellResult?.error);
                throw new Error(
                  `Backend sync failed: ${sellResult?.error || "Unknown error"}`,
                );
              }

              console.log("✅ Backend sync successful");

              await queryClient.invalidateQueries();

              loadChartData(tokenCa, validTokenPrice, setCandles);

              toast.success(`Sold ${tokenAmount.toFixed(4)} ${tokenTicker}`, {
                id: toastId,
              });
              setAmount("");
              await refreshUser();

              // Auto-update all token components after trade
              if (tokenCurve) {
                await triggerTokenUpdate(
                  tokenCa,
                  tokenCurve,
                  Number(validTokenPrice),
                );
              }
            } catch (error) {
              const msg =
                error instanceof Error ? error.message : "Sell failed";
              toast.error(msg, { id: toastId });
            }
          }
        }
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Transaction failed";
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    }
  };

  const inputSection = (
    <>
      <div className="text-xs flex gap-4 justify-between text-[#87DDFF] font-semibold mb-2">
        <span className="w-full">Quantity</span>
        <span className="w-full">
          Balance:
          <span className="text-white">
            {" "}
            {formatToTwoDecimalsRoundedUp(balance)}{" "}
            {isBuy ? "BNB" : tokenTicker}
          </span>
        </span>
      </div>

      <div className="w-full flex px-3 gap-3 justify-between bg-[#2F6786] items-center">
        <input
          type="number"
          min="0"
          step="0.0001"
          value={amount}
          placeholder="0.00"
          onChange={(e) => {
            const val = e.target.value;
            const num = parseFloat(val);
            if (isConnected && num > balance) {
              toast.error(
                `Insufficient ${isBuy ? "BNB" : tokenTicker} balance`,
              );
              return;
            }
            setAmount(val);
          }}
          className="w-full h-16 text-white py-6 rounded-md placeholder-[#87DDFF] mb-3 bg-transparent outline-none"
        />
        <div className="flex items-center justify-center gap-1 bg-[#489ECC] rounded-full py-2 px-3">
          <span className="relative flex items-center justify-center h-6 w-6 rounded-full overflow-hidden">
            <Image
              alt=""
              src={isBuy ? "/bnb-logo.svg" : tokenImage}
              layout="fill"
              objectFit="contain"
              objectPosition="center"
            />
          </span>
          <span className="text-white text-xs font-semibold">
            {isBuy ? "BNB" : tokenTicker}
          </span>
        </div>
      </div>

      {/* Quick buttons */}
      {isBuy && (
        <div className="flex justify-between text-[10px] sm:text-xs space-x-2 font-medium pt-3">
          <button
            onClick={() => setAmount("0")}
            className="bg-[#2F6786] text-gray-200 px-2 py-2 rounded-full"
          >
            Reset
          </button>
          <button
            onClick={() => setAmount("0.1")}
            className={`px-2 py-2 rounded-full ${
              balance >= 0.1
                ? "bg-[#013253] text-gray-200"
                : "bg-[#0a0a0a53] text-[#868686] cursor-not-allowed"
            }`}
            disabled={balance < 0.1}
          >
            0.1 BNB
          </button>
          <button
            onClick={() => setAmount("0.5")}
            className={`px-2 py-2 rounded-full ${
              balance >= 0.5
                ? "bg-[#013253] text-gray-200"
                : "bg-[#0a0a0a53] text-[#868686] cursor-not-allowed"
            }`}
            disabled={balance < 0.5}
          >
            0.5 BNB
          </button>
          <button
            onClick={() => setAmount("1")}
            className={`px-2 py-2 rounded-full ${
              balance >= 1
                ? "bg-[#013253] text-gray-200"
                : "bg-[#0a0a0a53] text-[#868686] cursor-not-allowed"
            }`}
            disabled={balance < 1}
          >
            1 BNB
          </button>
          <button
            onClick={() => setAmount(balance.toString())}
            className="px-2 py-2 bg-[#2F6786] rounded-full text-gray-200"
          >
            Max
          </button>
        </div>
      )}

      {!isBuy && (
        <div className="flex justify-between text-xs space-x-2 font-medium pt-3">
          <button
            onClick={() => setAmount("0")}
            className="bg-[#2F6786] text-gray-200 px-3 py-2 rounded-full"
          >
            Reset
          </button>
          <button
            onClick={() => setAmount((balance / 4).toString())}
            className="px-3 py-2 rounded-full bg-[#013253] text-gray-200"
          >
            25%
          </button>
          <button
            onClick={() => setAmount((balance / 2).toString())}
            className="px-3 py-2 rounded-full bg-[#013253] text-gray-200"
          >
            50%
          </button>
          <button
            onClick={() => setAmount(((balance * 3) / 4).toString())}
            className="px-3 py-2 rounded-full bg-[#013253] text-gray-200"
          >
            75%
          </button>
          <button
            onClick={() => setAmount(Math.floor(balance).toString())}
            className="px-3 py-2 bg-[#2F6786] rounded-full text-gray-200"
          >
            Max
          </button>
        </div>
      )}

      <div className="text-xs flex gap-3 justify-between items-center text-[#87DDFF] font-semibold mt-4">
        <span>Min Received</span>
        <span className="text-white font-bold">{minReceivedDisplay}</span>
      </div>

      <div className="text-xs flex justify-between items-center text-[#87DDFF] font-semibold mt-4">
        <span>Advanced settings</span>
        <span
          className={`relative flex items-center justify-center h-5 w-5 cursor-pointer ml-auto transition-transform ${
            isCollapsed ? "" : "rotate-180"
          }`}
          onClick={() => setIsCollapsed((p) => !p)}
        >
          <Image
            alt="arrow"
            src="/Reveal arrow.png"
            layout="fill"
            objectFit="contain"
          />
        </span>
      </div>

      <AnimatePresence>
        {!isCollapsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="border border-[#38B9FF] rounded-md py-4 mt-2"
          >
            <div className="text-xs text-[#87DDFF] mb-3 px-4">Max Slippage</div>
            <input
              type="text"
              value={selectedSlippage}
              onChange={(e) => setSelectedSlippage(e.target.value)}
              placeholder="Enter custom slippage"
              className="w-full h-14 bg-[#2F6786] text-white text-sm px-3 py-4 mb-3 outline-none"
            />

            <div className="grid grid-cols-4 gap-2 px-2">
              {["1%", "2.5%", "5%", "Max"].map((label) => (
                <button
                  key={label}
                  className={`py-2 text-xs transition-colors bg-[#013253] text-gray-200 hover:opacity-80 px-3 rounded-full ${
                    selectedSlippage === label ? "bg-[#2F6786]" : ""
                  }`}
                  onClick={() => setSelectedSlippage(label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        disabled={loading}
        onClick={handleTransaction}
        className={`mt-4 w-full px-3 py-4 relative rounded-full text-xs font-semibold overflow-hidden ${
          tab === "buy" ? "bg-[#06D57B]" : "bg-[#fe3c3cf4]"
        } ${loading ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        {loading ? (
          <div className="flex mx-auto justify-center items-center">
            <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
          </div>
        ) : (
          `${tab === "buy" ? "Buy" : "Sell"} ${tokenName}`
        )}
      </button>
    </>
  );

  return (
    <>
      {/* Desktop */}
      <div className="hidden sm:block w-full max-w-96 p-4 rounded-[18px] box-bg text-white space-y-4 transition-class">
        <div className="bg-[#013253] rounded-full flex items-center overflow-hidden">
          <button
            onClick={(e) => {
              ripple(e);
              setTab("buy");
              setAmount("");
            }}
            className={`w-full relative text-xs py-4 font-semibold overflow-hidden rounded-full ${
              tab === "buy" ? "bg-[#06D57B]" : ""
            }`}
          >
            Buy
          </button>
          <button
            onClick={(e) => {
              ripple(e);
              setTab("sell");
              setAmount("");
            }}
            className={`w-full text-xs py-4 font-semibold rounded-full relative overflow-hidden ${
              tab === "sell" ? "bg-[#fe3c3cf4]" : ""
            }`}
          >
            Sell
          </button>
        </div>
        {inputSection}
      </div>

      {/* Mobile */}
      <div className="sm:hidden z-1000 fixed bottom-4 left-1/2 transform -translate-x-1/2 w-[90%] flex items-center justify-between bg-[#013253] rounded-full">
        <button
          onClick={(e) => {
            ripple(e);
            setTab("buy");
            setModalOpen(true);
          }}
          className="text-xs overflow-hidden relative text-white font-semibold flex w-full items-center justify-center bg-[#06D57B] px-5 py-4 rounded-full"
        >
          Buy
        </button>
        <button
          onClick={(e) => {
            ripple(e);
            setTab("sell");
            setModalOpen(true);
          }}
          className="text-xs overflow-hidden relative flex w-full items-center justify-center text-white font-semibold px-5 py-4 rounded-full"
        >
          Sell
        </button>
      </div>

      {/* Mobile Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            className="fixed inset-0 bg-[#0077D3] bg-opacity-80 z-1100 flex items-center justify-center p-4 transition-class"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              className="box-bg w-full max-w-sm p-5 rounded-xl text-white"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.8 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <div className="text-center mb-4">
                <div className="w-full flex items-center justify-center mb-2">
                  <button
                    onClick={(e) => {
                      ripple(e);
                      setTab("buy");
                      setAmount("");
                    }}
                    className={`text-xs overflow-hidden text-white font-semibold flex w-full items-center justify-center px-5 py-4 rounded-full relative ${
                      tab === "buy" ? "bg-[#06D57B]" : ""
                    }`}
                  >
                    Buy
                  </button>
                  <button
                    onClick={(e) => {
                      ripple(e);
                      setTab("sell");
                      setAmount("");
                    }}
                    className={`text-xs overflow-hidden text-white font-semibold flex w-full items-center justify-center px-5 py-4 rounded-full relative ${
                      tab === "sell" ? "bg-[#fe3c3cf4]" : ""
                    }`}
                  >
                    Sell
                  </button>
                </div>
              </div>
              {inputSection}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
