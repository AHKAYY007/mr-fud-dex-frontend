import { fetchAllTokens } from "@/lib/api";
import { Suspense } from "react";
import TokenPage from "./token-client";
import { fetchCirculatingSupply } from "@/web3/utils/fetchCirculatingSupply";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";
import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { getTokenPrice } from "@/lib/api/price";
import { checkHasGraduated } from "@/web3/utils/checkHasGraduated";
import { getLiveDEXPrice } from "@/web3/functions/getLiveDEXPrice";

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

interface PageProps {
  params: Promise<{ id: string }>;
}

interface Token {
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
  __v: number;
}

export default async function Page({ params }: PageProps) {
  const tokens = await fetchAllTokens();
  const param = await params;
  const token = tokens.find((t: Token) => t.contractAddress === param.id);

  if (!token) {
    return (
      <div className="text-white p-8 m-auto">
        <h2 className="text-xl font-bold">Oops Token not found.</h2>
        <p className="text-sm text-[#87DDFF]">
          The token you are looking for does not exist or has not been listed
          yet.
        </p>
      </div>
    );
  }

  let resolvedPrice = token.currentPrice;
  let marketCap = token.marketCap;
  const volume24h = token.volume24h;

  // Check graduation status on the server
  const graduated = token.percentageGraduated >= 100; // Use backend data instead of contract call

  try {
    if (graduated) {
      // Graduated token → try live DEX price first, then fallback to external APIs
      let externalPrice = 0;

      // Try live DEX price first
      const bnbPrice = await getBNBPrice();
      const dexPriceData = await getLiveDEXPrice(
        token.curveAddress as `0x${string}`,
        bnbPrice,
      );
      if (dexPriceData) {
        externalPrice = dexPriceData.priceUSD; // Use USD price directly
        console.log("✅ Using live DEX price:", dexPriceData.priceUSD, "USD");

        // Calculate market cap using our own methodology (like DexScreener does)
        try {
          const circulatingSupplyStr = await fetchCirculatingSupply(
            token.curveAddress as `0x${string}`,
          );
          const circulatingSupply = 1_000_000_000;

          if (circulatingSupply > 0) {
            marketCap = externalPrice * circulatingSupply;
            console.log("Calculated market cap from circulating supply:", {
              price: externalPrice,
              supply: circulatingSupply,
              marketCap: marketCap,
              calculation: `${externalPrice} * ${circulatingSupply} = ${marketCap}`,
            });
          } else {
            // Fallback to total supply if circulating supply is 0
            marketCap = externalPrice * token.totalSupply;
            console.log(
              "Calculated market cap from total supply (circulating supply was 0):",
              {
                price: externalPrice,
                totalSupply: token.totalSupply,
                marketCap: marketCap,
                calculation: `${externalPrice} * ${token.totalSupply} = ${marketCap}`,
              },
            );
          }
        } catch (supplyError) {
          console.error(
            "Failed to get circulating supply for market cap:",
            supplyError,
          );
          marketCap = externalPrice * token.totalSupply;
          console.log(
            "Fallback market cap calculation using total supply:",
            marketCap,
          );
        }
      } else {
        console.log("⚠️ Live DEX price failed, trying external APIs...");

        // Try Moralis as fallback
        const moralisData = await getTokenPrice(token.contractAddress);
        console.log("Moralis data fetched:", moralisData);

        if (moralisData?.usdPrice && moralisData.usdPrice > 0) {
          externalPrice = moralisData.usdPrice;
          console.log("Using Moralis price:", moralisData.usdPrice);
        } else {
          // Fallback to DexScreener if Moralis fails
          console.log("Moralis failed or returned 0, trying DexScreener...");
          try {
            const dexResponse = await fetch(
              `https://api.dexscreener.com/token-pairs/v1/bsc/${token.contractAddress}`,
            );
            const dexData: DexScreenerPair[] = await dexResponse.json();

            if (dexData && dexData.length > 0) {
              const pancakePairs = dexData.filter(
                (p: DexScreenerPair) => p.dexId === "pancakeswap",
              );
              const pair =
                pancakePairs.length > 0 ? pancakePairs[0] : dexData[0];
              const dexPrice = pair.priceUsd ? parseFloat(pair.priceUsd) : 0;

              if (dexPrice > 0) {
                externalPrice = dexPrice;
                console.log("Using DexScreener fallback price:", dexPrice);
              }
            }
          } catch (dexError) {
            console.error("DexScreener fallback failed:", dexError);
          }
        }
      }

      // If all APIs failed, fallback to backend data
      if (externalPrice === 0) {
        console.log("All APIs failed, using backend fallback...");
        resolvedPrice = token.currentPrice;
        const calculatedMarketCap = resolvedPrice * token.totalSupply;
        marketCap = token.marketCap > 0 ? token.marketCap : calculatedMarketCap;
        console.log(
          "Backend fallback - Price:",
          resolvedPrice,
          "Market Cap:",
          marketCap,
        );
      } else {
        // External price succeeded, use it
        resolvedPrice = externalPrice;

        // Market cap was already set above if dexPriceData was available
        if (marketCap === token.marketCap) {
          // Market cap wasn't set by DEX data, calculate it
          try {
            const circulatingSupplyStr = await fetchCirculatingSupply(
              token.curveAddress as `0x${string}`,
            );
            const circulatingSupply = Number(circulatingSupplyStr);

            if (circulatingSupply > 0) {
              marketCap = resolvedPrice * circulatingSupply;
              console.log(
                "External price with bonding curve supply - Price:",
                resolvedPrice,
                "Supply:",
                circulatingSupply,
                "Market Cap:",
                marketCap,
              );
            } else {
              marketCap = resolvedPrice * token.totalSupply;
              console.log(
                "External price with total supply - Price:",
                resolvedPrice,
                "Market Cap:",
                marketCap,
              );
            }
          } catch (supplyError) {
            console.error(
              "Failed to get circulating supply for market cap:",
              supplyError,
            );
            marketCap = resolvedPrice * token.totalSupply;
          }
        }
      }
    } else {
      // Non-graduated token → use bonding curve logic
      const bnbPrice = await getBNBPrice();
      const [nextPriceStr, circulatingSupplyStr] = await Promise.all([
        fetchTokenPriceInUSD(token.curveAddress as `0x${string}`, bnbPrice),
        fetchCirculatingSupply(token.curveAddress as `0x${string}`),
      ]);

      const curvePrice = Number(nextPriceStr);
      const circulatingSupply = Number(circulatingSupplyStr);

      let finalPrice = token.currentPrice;
      let finalSupply = 0;

      // Use bonding curve data if valid
      if (curvePrice > 0 && isFinite(curvePrice)) {
        finalPrice = curvePrice;
      }
      if (circulatingSupply > 0) {
        finalSupply = circulatingSupply;
      }

      // If bonding curve failed and token has high initial price, try external sources
      if (
        token.currentPrice > 100_000_000 &&
        (finalPrice === token.currentPrice || finalSupply === 0)
      ) {
        let externalPrice = 0;

        // Try Moralis first
        const moralisData = await getTokenPrice(token.contractAddress);
        console.log("Moralis data fetched for high-price token:", moralisData);

        if (moralisData?.usdPrice && moralisData.usdPrice > 0) {
          externalPrice = moralisData.usdPrice;
          console.log(
            "Using Moralis price for high-price token:",
            moralisData.usdPrice,
          );
        } else {
          // Fallback to DexScreener
          try {
            const dexResponse = await fetch(
              `https://api.dexscreener.com/token-pairs/v1/bsc/${token.contractAddress}`,
            );
            const dexData: DexScreenerPair[] = await dexResponse.json();

            if (dexData && dexData.length > 0) {
              const pancakePairs = dexData.filter(
                (p: DexScreenerPair) => p.dexId === "pancakeswap",
              );
              const pair =
                pancakePairs.length > 0 ? pancakePairs[0] : dexData[0];
              const dexPrice = pair.priceUsd ? parseFloat(pair.priceUsd) : 0;

              if (dexPrice > 0) {
                externalPrice = dexPrice;
                console.log(
                  "Using DexScreener fallback price for high-price token:",
                  dexPrice,
                );
              }
            }
          } catch (dexError) {
            console.error(
              "DexScreener fallback failed for high-price token:",
              dexError,
            );
          }
        }

        // Use external price if bonding curve failed
        if (externalPrice > 0 && finalPrice === token.currentPrice) {
          finalPrice = externalPrice;
        }
        // Use total supply if circulating supply is 0
        if (finalSupply === 0) {
          finalSupply = token.totalSupply;
        }
      }

      resolvedPrice = finalPrice;
      marketCap =
        resolvedPrice > 0 && finalSupply > 0
          ? resolvedPrice * finalSupply
          : token.marketCap > 0
            ? token.marketCap
            : token.currentPrice * token.totalSupply;
    }
  } catch (err) {
    console.error("Price enrichment failed:", err);
  }

  const enrichedToken = {
    ...token,
    currentPrice: resolvedPrice,
    marketCap,
    volume24h,
  };

  return (
    <Suspense
      fallback={<div className="text-white p-8 m-auto">Loading token...</div>}
    >
      <TokenPage token={enrichedToken} />
    </Suspense>
  );
}
