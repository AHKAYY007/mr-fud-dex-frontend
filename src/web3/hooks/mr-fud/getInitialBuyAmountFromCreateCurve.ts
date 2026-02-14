import { formatUnits } from "viem";
import { PublicClient } from "viem";

/**
 * Extracts the initial buy amount from a create curve transaction.
 * 
 * During token creation, the initial buy happens as part of the createCurve function
 * where BNB is sent to the curve contract and tokens are minted to the creator.
 * This function parses the transaction logs to get the actual amounts.
 * 
 * @param txHash - The transaction hash of the create curve call
 * @param creatorAddress - The creator's wallet address
 * @param publicClient - The public client for reading transaction data
 * @returns The amount of tokens bought during creation
 */
export async function getInitialBuyAmountFromCreateCurve(
  txHash: `0x${string}`,
  creatorAddress: `0x${string}`,
  publicClient: PublicClient
): Promise<bigint | null> {
  try {
    console.log("🔍 Extracting initial buy from create curve transaction:", txHash);
    
    // Get the transaction receipt
    const receipt = await publicClient.getTransactionReceipt({ hash: txHash });
    if (!receipt) {
      console.error("❌ Transaction receipt not found");
      return null;
    }

    // Get the transaction to see the BNB amount sent
    const tx = await publicClient.getTransaction({ hash: txHash });
    if (!tx) {
      console.error("❌ Transaction not found");
      return null;
    }

    console.log("💰 BNB amount sent to curve:", formatUnits(tx.value, 18));

    // Look for token transfer logs to the creator
    // The initial buy will show as a token transfer from null (0x000...000) to creator
    for (const log of receipt.logs) {
      // Check if this is a token transfer to the creator
      if (log.topics[0] && log.topics[0].toLowerCase() === "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef") { // Transfer event signature
        // Parse the transfer event
        const from = log.topics[1];
        const to = log.topics[2];
        
        // Check if transfer is from null address (0x000...000) to creator
        if (from === "0x0000000000000000000000000000000000000000000000000000000000000000" &&
            to?.toLowerCase() === creatorAddress.toLowerCase()) {
          
          // Extract the amount from the data field
          const amount = log.data;
          const amountBigInt = BigInt(amount);
          
          console.log("✅ Found initial token transfer to creator:", formatUnits(amountBigInt, 18));
          return amountBigInt;
        }
      }
    }

    console.error("❌ No initial token transfer found in transaction logs");
    return null;
    
  } catch (error) {
    console.error("❌ Error extracting initial buy amount:", error);
    return null;
  }
}
