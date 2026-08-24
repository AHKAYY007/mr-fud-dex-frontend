/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { readContract } from "wagmi/actions";
import { formatUnits } from "viem";
import { config } from "@/context/wagmi.config";
import abi from "@/web3/ABIs/bonding-curve.json";

/**
 * Client-side version: Reads the circulating supply (tokens sold) from the bonding curve contract.
 *
 * @param curveAddress - The deployed bonding curve contract address
 * @returns Circulating supply as a string (human-readable units)
 */
export const fetchCirculatingSupplyClient = async (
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
    const circulatingSupply = parseFloat(
      formatUnits(tokensSoldRaw as bigint, 18),
    );

    console.log("Circulating Supply (client):", circulatingSupply);

    return circulatingSupply.toString();
  } catch (error) {
    console.error("Failed to fetch circulating supply (client):", error);
    return "0"; // fallback value
  }
};
