/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { formatUnits } from "viem";
import { PublicClient } from "viem";

/**
 * Extracts the actual bought token amount from a create curve transaction.
 *
 * During token creation, the initial buy happens as part of the createCurve function
 * where BNB is sent to the curve contract and tokens are transferred from the curve
 * to the creator. This function parses the transaction logs to get the actual bought amount.
 *
 * The function looks for:
 * 1. The Bought event to identify the curve contract address
 * 2. The Transfer event from curve contract to creator (the actual purchase)
 *
 * @param txHash - The transaction hash of the create curve call
 * @param creatorAddress - The creator's wallet address
 * @param publicClient - The public client for reading transaction data
 * @returns The amount of tokens bought during creation
 */
export async function getInitialBuyAmountFromCreateCurve(
  txHash: `0x${string}`,
  creatorAddress: `0x${string}`,
  publicClient: PublicClient,
): Promise<bigint | null> {
  try {
    console.log(
      "🔍 Extracting initial buy from create curve transaction:",
      txHash,
    );
    console.log("👤 Creator address:", creatorAddress);
    console.log("👤 Creator address length:", creatorAddress.length);
    console.log("👤 Creator address lowercase:", creatorAddress.toLowerCase());

    // Validate creator address format
    if (!creatorAddress.startsWith("0x") || creatorAddress.length !== 42) {
      console.error("❌ Invalid creator address format:", creatorAddress);
      return null;
    }

    // Get the transaction receipt
    const receipt = await publicClient.getTransactionReceipt({ hash: txHash });
    if (!receipt) {
      console.error("❌ Transaction receipt not found");
      return null;
    }

    console.log("📋 Total logs found:", receipt.logs.length);
    receipt.logs.forEach((log, index) => {
      console.log(`📝 Log ${index}:`);
      console.log("  - Address:", log.address);
      console.log("  - Topic 0:", log.topics[0]?.toLowerCase());
      console.log("  - Topic 1:", log.topics[1]?.toLowerCase());
      console.log("  - Topic 2:", log.topics[2]?.toLowerCase());
      console.log("  - Data:", log.data);
    });

    // Get the transaction to see the BNB amount sent
    const tx = await publicClient.getTransaction({ hash: txHash });
    if (!tx) {
      console.error("❌ Transaction not found");
      return null;
    }

    console.log("💰 BNB amount sent to curve:", formatUnits(tx.value, 18));

    // Look for token transfer logs to find the actual bought amount
    // We need to find the transfer FROM the curve contract TO the creator
    // This represents the actual tokens bought during creation

    // First, find the curve contract address from the transaction logs
    let curveAddress: `0x${string}` | null = null;

    for (const log of receipt.logs) {
      // Look for Bought event to identify the curve contract
      if (
        log.topics[0] &&
        log.topics[0].toLowerCase() ===
          "0xa9a40dec7a304e5915d11358b968c1e8d365992abf20f82285d1df1b30c8e24c"
      ) {
        // Bought event signature
        curveAddress = log.address as `0x${string}`;
        console.log("📍 Found curve contract address:", curveAddress);
        console.log("📍 Bought event details:", {
          address: log.address,
          topics: log.topics,
          data: log.data,
        });
        break;
      }
    }

    if (!curveAddress) {
      console.error(
        "❌ Could not identify curve contract address from transaction logs",
      );
      console.log("🔍 Checking all logs for Bought event signature...");
      receipt.logs.forEach((log, index) => {
        console.log(`Log ${index} topic0:`, log.topics[0]?.toLowerCase());
      });
      return null;
    }

    // Now look for the actual token transfer from curve to creator (the bought amount)
    console.log("🔍 Looking for Transfer events from curve to creator...");

    // First, let's check what the Bought event tells us
    console.log("🔍 Analyzing Bought event data...");
    const boughtEventLog = receipt.logs.find(
      (log) =>
        log.topics[0]?.toLowerCase() ===
        "0xa9a40dec7a304e5915d11358b968c1e8d365992abf20f82285d1df1b30c8e24c",
    );

    if (boughtEventLog) {
      console.log("📊 Bought event data:", boughtEventLog.data);
      // The Bought event data contains: tokens (uint256), tokenPrice (uint256)
      // But we need to check which is which by looking at the actual values

      // Parse both values
      const firstValue = BigInt("0x" + boughtEventLog.data.slice(2, 66)); // First 32 bytes
      const secondValue = BigInt("0x" + boughtEventLog.data.slice(66, 130)); // Second 32 bytes

      console.log("🔢 First value:", formatUnits(firstValue, 18));
      console.log("🔢 Second value:", formatUnits(secondValue, 18));

      // The token amount should be the larger value (tokens bought)
      // The price should be the smaller value (price per token)
      const tokensBought = firstValue > secondValue ? firstValue : secondValue;
      const tokenPrice = firstValue > secondValue ? secondValue : firstValue;

      console.log(
        "🎯 Tokens bought (corrected):",
        formatUnits(tokensBought, 18),
      );
      console.log("💰 Token price (corrected):", formatUnits(tokenPrice, 18));

      return tokensBought;
    }

    for (const log of receipt.logs) {
      // Check if this is a token transfer
      if (
        log.topics[0] &&
        log.topics[0].toLowerCase() ===
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
      ) {
        // Transfer event signature
        // Parse the transfer event
        const from = log.topics[1];
        const to = log.topics[2];

        console.log("🔄 Found Transfer event:");
        console.log("  - Log Address:", log.address);
        console.log("  - From:", from);
        console.log("  - To:", to);
        console.log("  - Amount:", log.data);
        console.log("  - Amount Formatted:", formatUnits(BigInt(log.data), 18));
        console.log(
          "  - Is From Curve:",
          from?.toLowerCase() === curveAddress.toLowerCase(),
        );
        console.log(
          "  - Is To Creator:",
          to?.toLowerCase() === creatorAddress.toLowerCase(),
        );
        console.log("  - Curve Address:", curveAddress.toLowerCase());
        console.log("  - Creator Address:", creatorAddress.toLowerCase());

        // Check if transfer is from curve contract to creator (this is the actual purchase)
        if (
          from?.toLowerCase() === curveAddress.toLowerCase() &&
          to?.toLowerCase() === creatorAddress.toLowerCase()
        ) {
          // Extract the amount from the data field
          const amount = log.data;
          const amountBigInt = BigInt(amount);

          console.log(
            "✅ Found actual token purchase amount:",
            formatUnits(amountBigInt, 18),
          );
          return amountBigInt;
        }
      }
    }

    console.error("❌ No token purchase transfer found in transaction logs");

    // Fallback: Try to find the total supply minted (null address to creator)
    console.log("🔄 Trying fallback: looking for total supply minted...");
    for (const log of receipt.logs) {
      if (
        log.topics[0] &&
        log.topics[0].toLowerCase() ===
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
      ) {
        // Transfer event signature
        const from = log.topics[1];
        const to = log.topics[2];

        if (
          from ===
            "0x0000000000000000000000000000000000000000000000000000000000000000" &&
          to?.toLowerCase() === creatorAddress.toLowerCase()
        ) {
          const amount = log.data;
          const amountBigInt = BigInt(amount);

          console.log(
            "⚠️ Fallback: Found total supply minted (not actual purchase):",
            formatUnits(amountBigInt, 18),
          );
          return amountBigInt;
        }
      }
    }

    console.error("❌ No token transfers found at all in transaction logs");
    return null;
  } catch (error) {
    console.error("❌ Error extracting initial buy amount:", error);
    return null;
  }
}
