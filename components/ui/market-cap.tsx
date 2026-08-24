"use client";
import { formatChangePercent, formatMarketCap } from "@/lib/utils";

type MarketCapProps = {
  marketCap: number;
  changePercent?: string | number;
};

const MarketCap = ({ marketCap, changePercent }: MarketCapProps) => {
  return (
    <div className="flex flex-col">
      <div className="text-base font-medium text-white">
        {formatMarketCap(marketCap)}
      </div>
      {changePercent ? formatChangePercent(changePercent) : ""}
    </div>
  );
};

export default MarketCap;
