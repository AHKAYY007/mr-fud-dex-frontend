"use client";
import React, { useState, useEffect } from "react";
import TokenStatsCard from "../components/cards/TokenStatsCard";
import BuySellCard from "../components/cards/BuySellCard";
import TokenDescription from "../components/TokenDescription";
import CommentThread from "../components/CommentThread";
import { useSearchParams } from "next/navigation";
import Token from "../components/token";
import { motion } from "framer-motion";
import { useAccount, useBalance } from "wagmi";
import BackButton from "@/components/buttons/backButton";
import GraduatedCard from "../components/cards/graduated";
import AntiFudCard from "../components/cards/anti-fud-card";
import TopHoldersCard from "../components/cards/topHoldersCard";
import { useTokenBalance } from "@/web3/hooks/mr-fud/useTokenBalance";
import { useReferralAndCreatorRewards } from "@/web3/hooks/mr-fud/useReferralAndCreatorRewards";
import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";
import LightweightTradingChart from "../components/testTradingViewWidget";
import useAutoSwitchChain from "@/web3/hooks/mr-fud/useAutoSwitchNetwork";
import { useCurveBNBBalance } from "@/web3/hooks/mr-fud/useCurveBNBBalance";
import { useHasGraduated } from "@/web3/hooks/mr-fud/useHasGraduated";
import { toast } from "react-hot-toast";
import DexScreenerEmbed from "../components/dex-screener-embed";
import { useRaisedEth } from "@/web3/hooks/mr-fud/useRaisedEth";
import RewardsSection from "../components/RewardsSection";

interface TokenData {
  _id: string;
  name: string;
  ticker: string;
  isBonding: boolean;
  description: string;
  bondingProgression: number;
  image: string;
  isAntiGeet: boolean;
  contractAddress: string;
  creatorWallet: string;
  launchType: string;
  telegram: string;
  twitter: string;
  website: string;
  totalSupply: number;
  initialPrice: number;
  volume24h: number;
  hardcap: number;
  curveAddress: string;
  currentPrice: number;
  buyCount24h: number;
  sellCount24h: number;
  createdAt: string;
  updatedAt: string;
  marketCap: number;
  percentageGraduated: number;
  __v: number;
}

interface DexScreenerPair {
  chainId: string;
  dexId: string;
  pairAddress: string;
  baseToken: {
    address: string;
    name: string;
    symbol: string;
  };
  quoteToken: {
    address: string;
    name: string;
    symbol: string;
  };
  priceNative?: string;
  priceUsd?: string;
  volume?: { [key: string]: number }; // e.g., { h24: number }
  liquidity?: {
    usd?: number;
    base?: number;
    quote?: number;
  };
  fdv?: number;
  marketCap?: number;
  // other fields as per schema
}

export default function TokenDetails({ token }: { token: TokenData }) {
  useAutoSwitchChain("testnet");

  const [tokenPrice, setTokenPrice] = useState<number>(token.currentPrice);
  const [marketCap, setMarketCap] = useState<number>(token.marketCap);
  const [volume24h, setVolume24h] = useState<number>(token.volume24h);
  const [liquidity, setLiquidity] = useState<number>(0);
  const {raisedEth} = useRaisedEth(token.curveAddress as `0x${string}`);

  const formatSig2 = (price: number | undefined): number => {
    if (!price || price <= 0) return 0;
    return parseFloat(Number(price).toPrecision(2));
  };

  const { hasGraduated, isLoading: loadingGraduated } = useHasGraduated(
    token.curveAddress as `0x${string}`
  );

  useEffect(() => {
    if (loadingGraduated) {
      toast.loading(" ");
    } else {
      toast.dismiss();
    }
  }, [loadingGraduated]);

  useEffect(() => {
    // Skip if graduation check is still pending
    if (loadingGraduated || hasGraduated === null) return;

    const fetchData = async () => {
      if (!hasGraduated) {
        // Not graduated → use bonding curve price
        try {
          const bnbPrice = await getBNBPrice();
          const nextPrice = await fetchTokenPriceInUSD(
            token.curveAddress as `0x${string}`,
            bnbPrice
          );

          const numericPrice = Number(nextPrice);
          if (numericPrice > 0) {
            setTokenPrice(numericPrice);
          }
        } catch (error) {
          console.error("Curve price fetch failed:", error);
        }
      }
    };


    fetchData();

    const interval = setInterval(fetchData, 120000); // every 2 min

    return () => clearInterval(interval);
  }, [hasGraduated, loadingGraduated, token.contractAddress, token.curveAddress]);

  const change = tokenPrice
    ? ((tokenPrice - token.initialPrice) / token.initialPrice) * 100
    : 0;

  const searchParams = useSearchParams();
  const ref = searchParams.get("ref");
  const isValidRef = ref?.startsWith("0x") && ref.length === 42;

  const { address, isConnected } = useAccount();
  const { balance: balanceOfToken } = useTokenBalance(
    token?.contractAddress as `0x${string}`
  );
  const tokenBalance = Number(balanceOfToken);

  const { referralReward, creatorReward } = useReferralAndCreatorRewards(
    token?.curveAddress as `0x${string}`,
    token.creatorWallet as `0x${string}`
  );

  const { data: balanceData } = useBalance({
    address,
    token: undefined,
    chainId: 56,
  });

  const userBalance = balanceData?.formatted ?? "0";

  // const curveBalance = useCurveBNBBalance(token.curveAddress as `0x${string}`);
const progress =
  token.hardcap > 0 && raisedEth
    ? Math.min((raisedEth / token.hardcap) * 100, 100)
    : 0;

      // console.log("curve bnb balance is :", curveBalance);  

  const tokenPriceSig2 = formatSig2(tokenPrice);

  return token ? (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="w-full mx-auto space-y-6 px-4 sm:px-8 md:px-16 py-8 pb-18"
    >
      <BackButton />

      <Token
        address={token?.contractAddress || ""}
        tokenName={token?.name || ""}
        tokenTicker={token?.ticker || ""}
        image={token?.image || ""}
        tokenCreatedDate={token?.createdAt || ""}
        tokenId={token?.contractAddress || ""}
        tokenPrice={tokenPriceSig2}
        changePerDay={change}
        referalCode={address && address}
        rating={1}
      />

      <TokenStatsCard
        mCap={marketCap} // fallback if DexScreener fails
        tokenName={token?.name || ""}
        tokenTicker={token?.ticker || ""}
        tokenImage={token?.image || ""}
        tokenCreatedDate={token?.createdAt || ""}
        tokenId={token?.contractAddress || ""}
        referalCode={address && address}
        referalReward={referralReward.toString() || "0"}
        creatorReward={creatorReward.toString() || "0"}
        volumePerDay={volume24h.toString()}
        rating={1}
        gainPercent={change}
        liquidity={liquidity.toString()}
      />

      <div className="flex items-start justify-start gap-4 w-full flex-wrap lg:flex-nowrap">
        <div className="flex flex-col items-start justify-start w-full gap-4">
          <div className="flex w-full lg:flex-nowrap flex-wrap items-start justify-start gap-4">
            <div className="flex flex-col items-start justify-start gap-4 w-full">
              {/* Chart */}
              {hasGraduated ? (
                <DexScreenerEmbed
                  pair={
                    token.contractAddress as `0x${string}`
                  }
                />
              ) : (
                <LightweightTradingChart
                  pairAddress={token.contractAddress}
                  currentPrice={tokenPriceSig2}
                />
              )}
              <div className="hidden lg:flex lg:flex-col w-full items-start justify-start gap-4">
                {/* Token Description */}
                <TokenDescription
                  description={token.description || ""}
                  twitter={token.twitter || ""}
                  telegram={token.telegram || ""}
                  ca={token?.contractAddress || ""}
                  createdDate={token?.createdAt || ""}
                  website={token.website || ""}
                />

                {/* Comment Thread */}
                <CommentThread
                  tokenId={token._id}
                  isConnected={isConnected}
                  ca={token?.contractAddress || ""}
                  tokenCurve={token?.curveAddress || ""}
                  createdDate={token?.createdAt || ""}
                  tokenName={token?.name || "token name"}
                />
              </div>
            </div>

            <div className="max-sm:hidden flex flex-nowrap lg:flex-col gap-4 items-start justify-start w-full lg:max-w-96">
              {/* Buy/Sell Tabs */}
              <BuySellCard
                BNBbalance={Number(userBalance)}
                tokenBalance={tokenBalance || 0}
                tokenName={token?.name || ""}
                tokenPrice={tokenPriceSig2}
                tokenChain={"BSC"}
                tokenCa={token?.contractAddress || ""}
                tokenImage={token?.image}
                tokenTicker={token.ticker}
                tokenCurve={token?.curveAddress}
                referralCode={
                  isValidRef
                    ? ref
                    : "0x0000000000000000000000000000000000000000"
                }
                curveAddress={token.curveAddress}
                isGraduated={hasGraduated || false}
              />
              <div className="flex flex-col items-start justify-start gap-4 w-full">
                <GraduatedCard
                  tokenCa={token.contractAddress as `0x${string}`}
                  notPassedBondingCurve={false}
                  rating={progress || 0}
                  targetAmount={token.hardcap || 10}
                  curveAddress={token.curveAddress as `0x${string}`}
                />
                <AntiFudCard antiFudEnabled={token.isAntiGeet} />
                <div className="lg:flex w-full items-center justify-center hidden">
                  <TopHoldersCard
                    tokenCa={token.contractAddress}
                    tokenCurve={token?.curveAddress || ""}
                  />
                </div>
              </div>
            </div>
            <div className="sm:flex lg:hidden w-full items-center justify-center hidden">
              <TopHoldersCard
                tokenCa={token.contractAddress}
                tokenCurve={token?.curveAddress || ""}
              />
            </div>
          </div>
        </div>

        <div className="lg:hidden flex flex-col w-full items-start justify-start gap-4">
          {/* Token Description */}
          <TokenDescription
            ca={token?.contractAddress || ""}
            createdDate={token?.createdAt || ""}
            description={token?.description || ""}
            twitter={token.twitter}
            telegram={token.telegram}
            website={token.website || ""}
          />

          <div className="max-sm:flex hidden w-full flex-wrap sm:flex-col gap-4 items-start justify-start">
            {/* Buy/Sell Tabs */}
            <BuySellCard
              BNBbalance={Number(userBalance)}
              tokenBalance={tokenBalance || 0}
              tokenName={token?.name || ""}
              tokenPrice={tokenPriceSig2}
              tokenChain={"BSC"}
              tokenCa={token?.contractAddress || ""}
              tokenImage={token?.image}
              tokenTicker={token.ticker}
              tokenCurve={token?.curveAddress}
              referralCode={
                isValidRef ? ref : "0x0000000000000000000000000000000000000000"
              }
              curveAddress={token.curveAddress}
              isGraduated={hasGraduated || false}
            />
            <GraduatedCard
              tokenCa={token.contractAddress as `0x${string}`}
              notPassedBondingCurve={false}
              rating={progress || 0}
              targetAmount={token.hardcap || 10}
              curveAddress={token.curveAddress as `0x${string}`}
              // isGraduated={isGraduated}
            />
            <AntiFudCard antiFudEnabled={token.isAntiGeet} />
          </div>

          {/* Comment Thread */}
          <CommentThread
            tokenId={token._id}
            isConnected={isConnected}
            ca={token?.contractAddress || ""}
            createdDate={token?.createdAt || ""}
            tokenName={token.name || "token name"}
            tokenCurve={token?.curveAddress || ""}
          />
        </div>
      </div>
       {isConnected && (
    <div className="w-full py-8">
      <RewardsSection
        curveAddress={token.curveAddress as `0x${string}`}
        tokenCreator={token.creatorWallet}
      />
    </div>
  )}
    </motion.div>
  ) : (
    <div className="flex items-center justify-center h-screen bg-[#0D0D0D]"></div>
  );

 
}
