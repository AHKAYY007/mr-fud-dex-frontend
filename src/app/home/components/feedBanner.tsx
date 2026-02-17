"use client";

import BannerTokenCard from "./cards/bannerCard";
import TokenCard from "./cards/token";
import { useTokens } from "@/context/TokensContext";
import { useRipple } from "@/hooks/useRipple";
import { Token } from "@/context/TokensContext";
import SmartLink from "@/components/SmartLink";
import { useBNBPriceContext } from "@/web3/hooks/BNBPriceContext";

export default function Banner() {
  const { price: bnbPrice } = useBNBPriceContext(); // unused for now, but kept
  const { tokens, loading } = useTokens();
  const ripple = useRipple();

  let mobileOrder: Token[] = [];
  let desktopOrder: Token[] = [];

  if (tokens && tokens.length >= 3) {
    const recentThree = tokens.slice(-3);

    const sortedByMarketCap = [...recentThree].sort((a, b) => {
      const capA = a.currentPrice * a.totalSupply;
      const capB = b.currentPrice * b.totalSupply;
      return capB - capA; // descending = biggest first
    });

    mobileOrder = sortedByMarketCap;
    desktopOrder = [
      sortedByMarketCap[1], // middle → biggest
      sortedByMarketCap[0],
      sortedByMarketCap[2],
    ];
  }

  return (
    <section className="relative max-sm:p-3 sm:py-12 w-full md:h-[373px] sm:mt-36 rounded-[20px] flex flex-col items-center justify-center bg-pattern min-h-60">
      {loading ? (
        <div className="flex justify-center items-center h-20">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
        </div>
      ) : (
        <>
          {mobileOrder.length >= 3 && (
            <>
              {/* Mobile CTA */}
              <div className="sm:hidden flex w-full items-center justify-center my-3">
                <SmartLink
                  href="/create/token"
                  className="bg-[#00C3FE] w-[80%] rounded-full text-center py-3.5 text-xs font-semibold text-white relative overflow-hidden"
                  onClick={ripple}
                >
                  Launch a token
                </SmartLink>
              </div>

              {/* Mobile Layout */}
              <div className="z-20 md:hidden items-center justify-center w-full flex flex-wrap gap-4 sm:px-10">
                <div className="transition-all duration-500 items-center justify-center w-full flex flex-wrap gap-4">
                  {mobileOrder.map((token) => (
                    <SmartLink
                      key={token._id}
                      href={`/token/${token.contractAddress}`}
                      className="transition-transform h-full relative duration-500 w-full max-w-[20rem]"
                    >
                      <TokenCard
                        className="card-gradient-wrapper"
                        ticker={token.ticker}
                        name={token.name}
                        ca={token.contractAddress}
                        price={token.currentPrice}
                        hardcap={token.hardcap}
                        curveAddress={token.curveAddress}
                        createdBy={token.creatorWallet}
                        image={token.image}
                        id={token._id}
                        createdTime={token.createdAt}
                        totalSupply={token.totalSupply} // important for internal MC calc
                      />
                    </SmartLink>
                  ))}
                </div>
              </div>

              {/* Desktop Layout – using BannerTokenCard */}
              <div className="z-20 hidden md:flex gap-4 items-center justify-center w-full px-6 lg:gap-8 xl:gap-16 sm:px-10">
                {desktopOrder.map((token, index) => (
                  <SmartLink
                    key={token._id}
                    href={`/token/${token.contractAddress}`}
                    className={`transition-transform ${
                      index === 1 ? "md:-top-28 z-10" : "md:-top-8"
                    } h-full relative duration-500 w-full max-w-[17rem]`}
                  >
                    <BannerTokenCard
                      ticker={token.ticker}
                      name={token.name}
                      ca={token.contractAddress}
                      marketCap={token.currentPrice * token.totalSupply} // BannerTokenCard still accepts it
                      createdBy={token.creatorWallet}
                      hardcap={token.hardcap}

price={token.currentPrice}
                      curveAddress={token.curveAddress}
                      rating={token.percentageGraduated}
                      image={token.image}
                      id={token._id}
                      createdTime={token.createdAt}
                      position={index + 1}
                    />
                  </SmartLink>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}