"use server";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { readContract } from "wagmi/actions";
import { formatUnits } from "viem";
import { config } from "@/context/wagmi.config";
import abi from "@/web3/ABIs/bonding-curve.json";

/**
 * Fetches the USD price of one token based on bonding curve pool state.
 *
 * @param curveAddress - The deployed bonding curve contract address
 * @param bnbPrice - The current price of BNB in USD
 * @returns The price of one token in USD as a string
 */
export const fetchTokenPriceInUSD = async (
  curveAddress: `0x${string}`,
  bnbPrice: number,
): Promise<string> => {
  try {
    // Read raisedETH (BNB in pool)
    const raisedEthRaw = await readContract(config, {
      address: curveAddress,
      abi,
      functionName: "raisedETH",
    });

    // Read tokensSold (tokens in pool / circulating supply)
    const tokensSoldRaw = await readContract(config, {
      address: curveAddress,
      abi,
      functionName: "tokensSold",
    });

    // Convert BigInt to float with 18 decimals
    const raisedEth = parseFloat(formatUnits(raisedEthRaw as bigint, 18));
    console.log("raised Eth", raisedEth);
    const tokensSold = parseFloat(formatUnits(tokensSoldRaw as bigint, 18));
    console.log("tokens Sold", tokensSold);

    if (tokensSold === 0) {
      return "0.000000"; // avoid division by zero
    }

    const tokenForSale = 1_000_000_000 - tokensSold;
    console.log("token for sale", tokenForSale);
    // Price per token in BNB
    const pricePerTokenInBNB = raisedEth / tokenForSale;

    // Convert to USD
    const priceInUSD = pricePerTokenInBNB * bnbPrice;
    console.log("token Price in usd", priceInUSD);

    return priceInUSD.toFixed(6);
  } catch (error) {
    console.error("Failed to fetch token price in USD:", error);
    return "0.000000"; // fallback value
  }
};
