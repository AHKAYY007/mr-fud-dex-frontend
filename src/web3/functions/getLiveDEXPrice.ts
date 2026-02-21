import { readContract } from "wagmi/actions";
import { formatUnits } from "viem";
import { config } from "@/context/wagmi.config";
import bondingCurveAbi from "@/web3/ABIs/bonding-curve.json";
import pancakeRouterAbi from "@/web3/ABIs/pancake-swap-v2-router-abi.json";
import pancakeFactoryAbi from "@/web3/ABIs/pancakeFactory.json";
import pancakePairAbi from "@/web3/ABIs/pancakePair.json";

// PancakeSwap contract addresses on BSC
const PANCAKE_ROUTER = "0x10ED43C718714eb63d5aA57B78B54704E256024E" as const;
const PANCAKE_FACTORY = "0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73" as const;

interface DEXPriceData {
  price: number;       // Price in BNB
  priceUSD: number;    // Price in USD
  marketCap: number;   // Market cap from DexScreener (or calculated)
  liquidity: number;   // Total liquidity in USD
  reserves: {
    token: number;
    wbnb: number;
  };
}

interface DexScreenerPair {
  dexId: string;
  priceUsd?: string;
  // ... other fields we don't use right now
}

interface DexScreenerResponse {
  [index: number]: DexScreenerPair;
}

/**
 * Calculate live DEX price for graduated tokens
 * @param curveAddress - The bonding curve contract address
 * @param bnbPriceUSD - Current BNB price in USD
 * @returns Live DEX price data
 */
export async function getLiveDEXPrice(
  curveAddress: `0x${string}`,
  bnbPriceUSD: number
): Promise<DEXPriceData | null> {
  try {
    // Step 1: Check if migration has occurred
    const [lpMigratedResult, migrationTriggeredResult] = await Promise.all([
      readContract(config, {
        address: curveAddress,
        abi: bondingCurveAbi,
        functionName: "lpMigrated",
      }),
      readContract(config, {
        address: curveAddress,
        abi: bondingCurveAbi,
        functionName: "migrationTriggered",
      }),
    ]);

    const lpMigrated = lpMigratedResult as boolean;
    const migrationTriggered = migrationTriggeredResult as boolean;

    if (!lpMigrated && !migrationTriggered) {
      console.log("Token has not migrated to DEX yet");
      return null;
    }

    // Step 2: Get token address from bonding curve
    const tokenAddressResult = await readContract(config, {
      address: curveAddress,
      abi: bondingCurveAbi,
      functionName: "token",
    });

    if (!tokenAddressResult) {
      console.log("Failed to get token address from bonding curve");
      return null;
    }

    const tokenAddress = tokenAddressResult as `0x${string}`;

    // Step 3: Get WBNB address from PancakeRouter
    const wbnbAddressResult = await readContract(config, {
      address: PANCAKE_ROUTER,
      abi: pancakeRouterAbi,
      functionName: "WETH",
    });

    if (!wbnbAddressResult) {
      console.log("Failed to get WBNB address from PancakeRouter");
      return null;
    }

    const wbnbAddress = wbnbAddressResult as `0x${string}`;

    // Step 4: Get pair address from PancakeFactory
    const pairAddressResult = await readContract(config, {
      address: PANCAKE_FACTORY,
      abi: pancakeFactoryAbi,
      functionName: "getPair",
      args: [tokenAddress, wbnbAddress],
    });

    if (!pairAddressResult) {
      console.log("Failed to get pair address from PancakeFactory");
      return null;
    }

    const pairAddress = pairAddressResult as `0x${string}`;

    if (pairAddress === "0x0000000000000000000000000000000000000000") {
      console.log("Pair does not exist on PancakeSwap");
      return null;
    }

    // Step 5: Get reserves & token0 from pair contract
    const [reservesResult, token0Result] = await Promise.all([
      readContract(config, {
        address: pairAddress,
        abi: pancakePairAbi,
        functionName: "getReserves",
      }),
      readContract(config, {
        address: pairAddress,
        abi: pancakePairAbi,
        functionName: "token0",
      }),
    ]);

    if (!reservesResult || !token0Result) {
      console.log("Failed to get reserves or token0 from pair contract");
      return null;
    }

    const reserves = reservesResult as [bigint, bigint, number];
    const token0 = token0Result as `0x${string}`;

    if (reserves[0] === 0n || reserves[1] === 0n) {
      console.log("Invalid reserves data (zero reserves):", reserves);
      return null;
    }

    // Step 6: Determine which reserve is for token vs WBNB
    let tokenReserve: bigint;
    let wbnbReserve: bigint;

    if (token0.toLowerCase() === tokenAddress.toLowerCase()) {
      tokenReserve = reserves[0];
      wbnbReserve = reserves[1];
    } else {
      tokenReserve = reserves[1];
      wbnbReserve = reserves[0];
    }

    // Step 7: Calculate price (both tokens use 18 decimals)
    const tokenReserveFormatted = parseFloat(formatUnits(tokenReserve, 18));
    const wbnbReserveFormatted = parseFloat(formatUnits(wbnbReserve, 18));

    if (tokenReserveFormatted === 0) {
      console.log("Token reserve is zero, cannot calculate price");
      return null;
    }

    const priceInBNB = wbnbReserveFormatted / tokenReserveFormatted;

    // Step 8: Try to get more accurate price from DexScreener
    let actualPriceInUSD = 0;

    try {
      const dexResponse = await fetch(`https://api.dexscreener.com/token-pairs/v1/bsc/${tokenAddress}`);
      if (dexResponse.ok) {
        const dexData: DexScreenerResponse = await dexResponse.json();

        if (dexData && dexData.length > 0) {
          const pancakePairs = dexData.filter((p) => p.dexId === "pancakeswap");
          const pair = pancakePairs.length > 0 ? pancakePairs[0] : dexData[0];

          actualPriceInUSD = pair.priceUsd ? parseFloat(pair.priceUsd) : 0;

          console.log("✅ DexScreener price fetched:", {
            dexPrice: actualPriceInUSD,
            calculatedPriceBNB: priceInBNB,
            calculatedPriceUSD: priceInBNB * bnbPriceUSD,
          });
        }
      }
    } catch (dexError) {
      console.log("DexScreener fetch failed, using calculated price:", dexError);
    }

    const finalPriceInUSD = actualPriceInUSD > 0 ? actualPriceInUSD : priceInBNB * bnbPriceUSD;

    console.log("✅ Live DEX price calculated:", {
      tokenAddress,
      pairAddress,
      tokenReserve: tokenReserveFormatted,
      wbnbReserve: wbnbReserveFormatted,
      calculatedPriceBNB: priceInBNB,
      dexScreenerPriceUSD: actualPriceInUSD,
      finalPriceUSD: finalPriceInUSD,
    });

    return {
      price: finalPriceInUSD / bnbPriceUSD, // price in BNB
      priceUSD: finalPriceInUSD,
      marketCap: 0, // usually calculated later using total/circulating supply
      liquidity: wbnbReserveFormatted * 2 * bnbPriceUSD, // approx total liquidity USD
      reserves: {
        token: tokenReserveFormatted,
        wbnb: wbnbReserveFormatted,
      },
    };
  } catch (error) {
    console.error("❌ Failed to calculate live DEX price:", error);
    return null;
  }
}