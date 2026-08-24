"use server";

import { readContract } from "wagmi/actions";
import { formatUnits } from "viem";
import { config } from "@/context/wagmi.config";
import abi from "@/web3/ABIs/bonding-curve.json";

/**
 * Reads the circulating supply (tokens sold) from the bonding curve contract.
 *
 * @param curveAddress - The deployed bonding curve contract address
 * @returns Circulating supply as a string (human-readable units)
 */
export const fetchCirculatingSupply = async (
  curveAddress: `0x${string}`,
): Promise<string> => {
  try {
    // Call tokensSold() to get circulating supply
    const tokensSoldRaw = await readContract(config, {
      address: curveAddress,
      abi,
      functionName: "tokensSold",
    });

    // Convert BigInt to human-readable float (assuming 18 decimals)
    const rawBigInt =
      typeof tokensSoldRaw === "bigint" ? tokensSoldRaw : BigInt(0);
    const circulatingSupply = parseFloat(formatUnits(rawBigInt, 18));

    console.log("Circulating Supply:", circulatingSupply);

    return circulatingSupply.toString();
  } catch (error) {
    console.error("Failed to fetch circulating supply:", error);
    return "0"; // fallback value
  }
};
