"use client";
import { useState } from "react";
import LeaderboardCard from "./cards/leaderboard-card";
import LeaderboardTable from "./leaderboard-table";
// import { Tokens } from "@/lib/data/mock-tokens";
import { useTokens } from "@/context/TokensContext";
import CreatorsTable from "./creators-tables";
import CreatorsCard from "./cards/creators";
import { creators } from "./creators-tables";



const Leaderboard = () => {
  const [activeTab, setActiveTab] = useState<
    "Marketcap" | "referrals" | "Creators"
  >("Marketcap");

  const { tokens, loading } = useTokens();
  // Sort tokens by market cap descending
  const sortedTokens = tokens
    ? [...tokens].sort(
        (a, b) =>
          b.currentPrice * b.totalSupply - a.currentPrice * a.totalSupply
      )
    : [];

  const tabs = ["Marketcap", "referrals", "Creators"];

  return (
    <>
      {loading && (
        <div className="flex mx-auto justify-center items-center h-40">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
        </div>
      )}
      {/* Tabs */}
      <div className="flex w-full items-center justify-start py-4">
        <div className="flex p-2 rounded-full cardthreebg">
          {/* bg-[#262626] */}
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as typeof activeTab)}
              className={`capitalize px-4 py-2 text-sm rounded-full transition-class cursor-pointer ${
                activeTab === tab
                  ? "bg-[#00C3FE] text-white font-medium"
                  : "text-[#FFFFFF] font-normal hover:text-white"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
      {/* Top 3 Leaderboard Cards */}
      {activeTab === "Marketcap" ? (
        <div className="flex items-center justify-center lg:flex-nowrap flex-wrap py-4 gap-4 w-full">
          {sortedTokens && sortedTokens.length > 0 ? (
            sortedTokens
              .slice(0, 3)
              .map((token, index) => (
                <LeaderboardCard
                  key={token.contractAddress}
                  index={index}
                  ticker={token.ticker}
                  name={token.name}
                  marketCap={token.totalSupply * token.currentPrice}
                  creator={token.creatorWallet}
                  imageUrl={token.image}
                  createdDate={token.createdAt}
                  id={token.contractAddress}
                />
              ))
          ) : (
            <div className="flex mx-auto justify-center items-center h-40">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-center lg:flex-nowrap flex-wrap py-4 gap-4 w-full">
          {creators && creators?.length >= 3 ? (
            creators
              .slice(0, 3)
              .map((token, index) => (
                <CreatorsCard
                  referralCount={token.referralCount}
                  key={index}
                  index={index}
                  earnedPercent={token.earnedPercent}
                  username={token.username}
                  walletAddress={token.walletAddress}
                  imageUrl={token.image}
                  joinedAt={token.joinedAt}
                />
              ))
          ) : (
            <div className="flex mx-auto justify-center items-center h-40">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
            </div>
          )}
        </div>
      )}
      {/* Leaderboard Table or Tab-specific content */}
      {/* bg-[#141414] */}
      <section className="cardthreebg rounded-xl space-y-10 flex-col w-full">
        {activeTab === "Marketcap" && <LeaderboardTable />}
        {activeTab === "referrals" && (
          // <div className="text-white text-center py-4">
          //   Referral rankings coming soon
          // </div>
          <CreatorsTable />
        )}
        {activeTab === "Creators" && (
          // <div className="text-white text-center py-4">coming soon</div>
          <CreatorsTable />
        )}
      </section>
    </>
  );
};

export default Leaderboard;
