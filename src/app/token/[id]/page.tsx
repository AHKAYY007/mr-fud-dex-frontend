"use server";
import { fetchAllTokens } from "@/lib/api";
import TokenPage from "./token-client";
import { fetchCirculatingSupply } from "@/app/functions/fetchCirculatingSupply";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";
import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { getTokenPrice } from "@/lib/api/price";
import { checkHasGraduated } from "@/app/functions/checkHasGraduated";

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
  let volume24h = token.volume24h;

  // Check graduation status on the server
  const graduated = await checkHasGraduated(token.curveAddress);

  try {
    if (graduated || token.currentPrice > 100_000_000) {
      // Graduated token → try Moralis first, fallback to DexScreener
      let resolvedPrice = 0;
      
      // Try Moralis first
      const moralisData = await getTokenPrice(token.contractAddress);
      console.log("Moralis data fetched:", moralisData);
      
      if (moralisData?.usdPrice && moralisData.usdPrice > 0) {
        resolvedPrice = moralisData.usdPrice;
        console.log("Using Moralis price:", moralisData.usdPrice);
      } else {
        // Fallback to DexScreener if Moralis fails or returns 0
        console.log("Moralis failed or returned 0, trying DexScreener...");
        try {
          const dexResponse = await fetch(
            `https://api.dexscreener.com/token-pairs/v1/bsc/${token.contractAddress}`
          );
          const dexData: DexScreenerPair[] = await dexResponse.json();
          
          if (dexData && dexData.length > 0) {
            const pancakePairs = dexData.filter(
              (p: DexScreenerPair) => p.dexId === "pancakeswap"
            );
            const pair = pancakePairs.length > 0 ? pancakePairs[0] : dexData[0];
            const dexPrice = pair.priceUsd ? parseFloat(pair.priceUsd) : 0;
            
            if (dexPrice > 0) {
              resolvedPrice = dexPrice;
              console.log("Using DexScreener fallback price:", dexPrice);
            }
          }
        } catch (dexError) {
          console.error("DexScreener fallback failed:", dexError);
          resolvedPrice = token.currentPrice; // Final fallback to backend price
        }
      }
      
      marketCap = resolvedPrice > 0 
        ? resolvedPrice * token.totalSupply 
        : token.marketCap > 0 ? token.marketCap : token.currentPrice * token.totalSupply;

      // Moralis/DexScreener doesn't give volume/liquidity → set to 0 for now
      volume24h = 0;
    } else {
      // Bonding curve token → use curve price
      const bnbPrice = await getBNBPrice();
      const nextPriceStr = await fetchTokenPriceInUSD(
        token.curveAddress as `0x${string}`,
        bnbPrice,
      );
      const nextPrice = Number(nextPriceStr);

      const circulatingSupply = await fetchCirculatingSupply(
        token.curveAddress as `0x${string}`,
      );

      // Guard against 0, Infinity, NaN
      if (nextPrice > 0 && isFinite(nextPrice)) {
        resolvedPrice = nextPrice;
      } else {
        resolvedPrice = token.currentPrice;
      }

      marketCap = resolvedPrice> 0 && Number(circulatingSupply) > 0 ? resolvedPrice * Number(circulatingSupply) : token.currentPrice * 1_000_000_000;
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

  console.log("Enriched token data:", enrichedToken);
  console.log("Token graduation status:", graduated);
  console.log("Resolved price:", resolvedPrice);
  console.log("Market Cap:", marketCap);
  return <TokenPage token={enrichedToken} />;
}
