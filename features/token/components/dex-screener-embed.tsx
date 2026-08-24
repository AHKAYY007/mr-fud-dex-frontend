"use client";
import React from "react";

const DexScreenerEmbed = ({ pair }: { pair: `0x${string}` }) => {
  return (
    <div className="sm:aspect-859/531 aspect-760/1050 w-full bg-[#004A7C] overflow-hidden rounded-[18px] p-4">
      <iframe
        className="w-full rounded-[10px] h-full"
        id="dexscreener-embed"
        title="DEX Screener Embed"
        src={`https://dexscreener.com/bsc/${pair}?embed=1&loadChartSettings=0&trades=0&tabs=0&info=0&chartLeftToolbar=0&chartDefaultOnMobile=1&chartTheme=dark&theme=dark&chartStyle=1&chartType=usd&interval=240`}
        frameBorder="0"
        allow="clipboard-write"
        allowFullScreen
      ></iframe>
    </div>
  );
};

export default DexScreenerEmbed;
