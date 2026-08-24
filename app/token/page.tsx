"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useState, useEffect, useRef } from "react";
import TokenStatsCard from "@/features/token/components/cards/TokenStatsCard";
import BuySellCard from "@/features/token/components/cards/BuySellCard";
import TokenDescription from "@/features/token/components/TokenDescription";
import CommentThread from "@/features/token/components/CommentThread";
import Token from "@/features/token/components/token";
import { motion } from "framer-motion";
import { useAccount, useBalance } from "wagmi";
import BackButton from "@/components/buttons/backButton";
import GraduatedCard from "@/features/token/components/cards/graduated";
import TopHoldersCard from "@/features/token/components/cards/topHoldersCard";
import DexScreenerEmbed from "@/features/token/components/dex-screener-embed";
import { fetchOcicatTokenPrice } from "@/lib/api";
import { toast } from "react-hot-toast";
import { CONSTANTS } from "@/web3/config/constants";
import { useTradeStore } from "@/store/tradeStore";
import { useOcicatBalance } from "@/web3/hooks/ocicat/useOcicatBalance";
import { fromWei } from "@/lib/utils";
import useAutoSwitchChain from "@/web3/hooks/mr-fud/useAutoSwitchNetwork";

export default function OcicatTokenPage() {
  useAutoSwitchChain("mainnet"); // Automatically switch to BSC Mainnet
  const { address, isConnected } = useAccount();
  const hasFetched = useRef(false);
  const tokenCa = CONSTANTS.OCICAT_TOKEN_ADDRESS;
  const trades = useTradeStore((state) => state.trades);
  const { balance } = useOcicatBalance();
  const userOcicatBalance = balance ? Number(fromWei(Number(balance), 6)) : 0;

  const [tokenData, setTokenData] = useState({
    price: 0,
    name: "Ocicat coin",
    marketCap: 0,
    volume24h: 0,
    liquidity: 0,
    creatorReward: 0,
    referralReward: 0,
    contractAddress: "",
    symbol: "OCC",
    ticker: "Ocicat",
    title: "Ocicat coin",
    image: "/cat_bg.jpg",
    description:
      "Ocicat is a unique deflationary token that powers the DREAMERS CLUB through the instrumentality of the DAO governance. Ocicat has created the platform that empowers systems through the DAO, NFT and MrFUD bonding curve token launches",
    twitter: "https://x.com/ocicattoken",
    telegram: "https://t.me/ocicatcoin",
    website: "https://www.ocicat.club",
    currentPrice: 0,
    changePerDay: 0,
    createdAt: "2023-01-20T16:40:40.443Z",
  });

  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;

    async function fetchPrice() {
      await toast.promise(
        fetchOcicatTokenPrice().then((data) => {
          setTokenData((prev) => ({
            ...prev,
            ...data,
          }));
        }),
        {
          loading: "",
          success: " 🐾",
          error: "Failed to fetch Ocicat price.",
        },
      );
    }

    fetchPrice();
  }, []);

  const { data: balanceData } = useBalance({
    address,
    token: undefined, // native token (BNB)
    chainId: 56, // BSC Mainnet
  });

  const userBalance = balanceData?.formatted ?? "0";

  return tokenData ? (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className={`w-full mx-auto space-y-6 px-4 sm:px-8 md:px-16 py-8 pb-18`}
    >
      {/* Back Button */}
      <BackButton />
      {/* Stats + Price Chart */}
      <Token
        address={tokenCa || ""}
        tokenName={tokenData.name || ""}
        tokenTicker={tokenData.ticker || ""}
        image={tokenData.image || ""}
        tokenPrice={tokenData.price}
        changePerDay={tokenData.changePerDay || 0}
        tokenCreatedDate={tokenData.createdAt || ""}
        // tokenId={token?._id || ""}
      />
      <TokenStatsCard
        mCap={tokenData.marketCap.toString()}
        tokenName={tokenData?.name || ""}
        tokenTicker={tokenData?.ticker || ""}
        tokenImage={tokenData?.image || ""}
        volumePerDay={(tokenData.volume24h || 0).toString()}
        tokenCreatedDate={tokenData?.createdAt || ""}
        rating={3}
        gainPercent={tokenData.changePerDay}
        liquidity={tokenData.liquidity.toString()}
        referalCode={address && address}
        // tokenId={tokenData?._id || ""}
      />
      <div className="flex items-start justify-start gap-4 w-full flex-wrap lg:flex-nowrap">
        <div className="flex flex-col items-start justify-start w-full gap-4">
          <div className="flex w-full lg:flex-nowrap flex-wrap items-start justify-start gap-4">
            <div className="flex flex-col items-start justify-start gap-4 w-full">
              {/* <TradingViewWidget pairAddress={token.contractAddress} /> */}
              <DexScreenerEmbed
                pair={
                  "0x1df65d3a75AeCd000A9c17c97E99993aF01DbcD1" as `0x${string}`
                }
              />

              <div className="hidden lg:flex lg:flex-col w-full items-start justify-start gap-4">
                {/* Token Description */}
                <TokenDescription
                  description={tokenData.description || ""}
                  twitter={"https://x.com/ocicattoken"}
                  telegram={tokenData.telegram || ""}
                  ca={tokenCa || ""}
                  website={tokenData.website}
                  createdDate={tokenData?.createdAt || ""}
                />

                {/* Comment Thread */}
                <CommentThread
                  // comments={comments}
                  isConnected={isConnected}
                  ca={tokenCa || ""}
                  tokenCurve={tokenCa || ""}
                  createdDate={tokenData?.createdAt || ""}
                  tokenName={tokenData?.name || "token name"}
                />
              </div>
            </div>

            <div className="max-sm:hidden flex flex-nowrap lg:flex-col gap-4 items-start justify-start w-full lg:max-w-96">
              {/* Buy/Sell Tabs */}
              <BuySellCard
                BNBbalance={Number(userBalance)}
                tokenBalance={userOcicatBalance}
                tokenName={tokenData?.name || ""}
                tokenPrice={tokenData.price}
                tokenChain={"BSC"}
                tokenCa={tokenCa || ""}
                tokenImage={tokenData?.image}
                tokenTicker={tokenData.ticker}
              />
              <div className="flex flex-col items-start justify-start gap-4 w-full">
                <GraduatedCard
                  rating={100}
                  notPassedBondingCurve={true}
                  tokenCa={tokenCa as `0x${string}`}
                />
                {/* <AntiFudCard antiFudEnabled={true} /> */}
                <div className="lg:flex w-full items-center justify-center hidden">
                  <TopHoldersCard
                    tokenCa={tokenCa}
                    tokenCurve={tokenCa || ""}
                  />
                </div>
              </div>
            </div>
            <div className="sm:flex lg:hidden w-full items-center justify-center hidden">
              <TopHoldersCard tokenCa={tokenCa} tokenCurve={tokenCa || ""} />
            </div>
          </div>
        </div>

        <div className="lg:hidden flex flex-col w-full items-start justify-start gap-4">
          {/* Token Description */}
          <TokenDescription
            ca={tokenCa || ""}
            createdDate={tokenData?.createdAt || ""}
            description={tokenData?.description || ""}
            twitter={"https://x.com/ocicattoken"}
            telegram={tokenData.telegram}
            website={tokenData.website}
          />

          <div className="max-sm:flex hidden w-full flex-wrap sm:flex-col gap-4 items-start justify-start">
            {/* Buy/Sell Tabs */}
            <BuySellCard
              BNBbalance={Number(userBalance)}
              tokenBalance={userOcicatBalance}
              tokenName={tokenData?.name || ""}
              tokenPrice={tokenData.price}
              tokenChain={"BSC"}
              tokenCa={tokenCa || ""}
              tokenImage={tokenData?.image}
              tokenTicker={tokenData.ticker}
            />
            <GraduatedCard
              rating={100}
              tokenCa={tokenCa as `0x${string}`}
              notPassedBondingCurve={true}
            />
            {/* <AntiFudCard antiFudEnabled={true} /> */}
          </div>

          {/* Comment Thread */}
          <CommentThread
            // comments={comments}
            isConnected={isConnected}
            ca={tokenCa || ""}
            tokenCurve={tokenCa || ""}
            createdDate={tokenData?.createdAt || ""}
            tokenName={tokenData.name || "token name"}
          />
        </div>
      </div>
    </motion.div>
  ) : (
    <div
      className={`flex items-center justify-center h-screen bg-[#0D0D0D]`}
    ></div>
  );
}
