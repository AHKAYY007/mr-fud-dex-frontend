"use client";

import { useTokens } from "@/context/TokensContext";
import TokenRow from "./token-row";

const LeaderboardTable = () => {
  const { tokens, loading } = useTokens();

  // Sort tokens by market cap descending
  const sortedTokens = tokens
    ? [...tokens].sort(
        (a, b) =>
          b.currentPrice * b.totalSupply - a.currentPrice * a.totalSupply
      )
    : [];
  


  return (
    <div className="w-full overflow-x-auto max-h-[calc(100vh-6rem)] box-bg rounded-xl p-4">
      <div className="min-w-[600px]">
        {/* Header */}
        <div className="grid grid-cols-3 text-[#87DDFF] text-base font-medium pb-3 border-[#38B9FF]">
          <div>Token</div>
          <div>Created By</div>
          <div>Market Cap</div>
        </div>

        {/* Rows */}
        {sortedTokens.length > 0 ? (
          sortedTokens.map((token, i) => (
            <TokenRow
              token={token}
              index={i}
              key={i}
              marketCap={token.currentPrice * token.totalSupply}
            />
          ))
        ) : (
          <div className="flex mx-auto justify-center items-center h-40">
            <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
          </div>
        )}
      </div>
    </div>
  );
};

export default LeaderboardTable;
