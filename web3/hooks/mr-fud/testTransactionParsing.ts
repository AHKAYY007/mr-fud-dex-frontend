/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { getInitialBuyAmountFromCreateCurve } from "./getInitialBuyAmountFromCreateCurve";
import { createPublicClient, http } from "viem";
import { bsc } from "viem/chains";

// Test function to debug the transaction parsing
export async function testTransactionParsing(
  txHash: string,
  creatorAddress: string,
) {
  console.log("🧪 Starting transaction parsing test...");

  const publicClient = createPublicClient({
    chain: bsc,
    transport: http(),
  });

  try {
    const result = await getInitialBuyAmountFromCreateCurve(
      txHash as `0x${string}`,
      creatorAddress as `0x${string}`,
      publicClient,
    );

    console.log("🎯 Final result:", result);
    console.log(
      "🎯 Formatted result:",
      result ? (Number(result) / 1e18).toString() : "null",
    );

    return result;
  } catch (error) {
    console.error("❌ Test failed:", error);
    return null;
  }
}
