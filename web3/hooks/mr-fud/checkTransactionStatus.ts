/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { PublicClient } from "viem";
import { toast } from "react-hot-toast";
import { hexToString } from "viem/utils";

export async function checkTxStatus(
  hash: `0x${string}`,
  client: PublicClient,
): Promise<boolean> {
  try {
    const receipt = await client.waitForTransactionReceipt({ hash });

    if (receipt.status === "success") return true;

    // Get the original transaction (this has `input`)
    const tx = await client.getTransaction({ hash });
    if (!tx) {
      toast.error("Transaction failed: Could not retrieve details.");
      return false;
    }

    try {
      // Try simulating the transaction again to capture revert data
      await client.call({
        to: tx.to!,
        data: tx.input ?? "0x",
      });
    } catch (err: unknown) {
      let reason = "Transaction reverted without a reason";

      if (typeof err === "object" && err && "data" in err) {
        const data = (err as { data?: string }).data;
        if (data && data.length > 138) {
          try {
            const reasonHex = data.slice(138);
            reason = hexToString(`0x${reasonHex}`);
          } catch {
            reason = "Failed to decode revert reason";
          }
        }
      } else if (err instanceof Error && err.message) {
        reason = err.message;
      }

      toast.error(`Transaction failed: ${reason}`);
      return false;
    }

    return false;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown transaction error";
    toast.error(`Transaction error: ${message}`);
    return false;
  }
}
