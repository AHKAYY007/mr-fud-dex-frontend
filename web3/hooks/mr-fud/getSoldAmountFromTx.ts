import { PublicClient, Log, decodeEventLog } from "viem";
import { toast } from "react-hot-toast";

// ABI fragments
const curveAbi = [
  {
    type: "event",
    name: "Sold",
    inputs: [
      { name: "seller", type: "address", indexed: true },
      { name: "tokensIn", type: "uint256", indexed: false },
      { name: "ethOut", type: "uint256", indexed: false },
    ],
  },
] as const;

type SoldEvent = {
  eventName: "Sold";
  args: { seller: `0x${string}`; tokensIn: bigint; ethOut: bigint };
};

export async function getSoldAmountFromTx(
  curveAddress: `0x${string}`,
  txHash: `0x${string}`,
  sellerAddress: `0x${string}`,
  client: PublicClient,
): Promise<bigint | null> {
  const maxRetries = 20;
  const delayMs = 2000;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const receipt = await client.getTransactionReceipt({ hash: txHash });
      if (receipt && receipt.logs.length > 0) {
        const parsedLogs: SoldEvent[] = receipt.logs
          .map((log: Log) => {
            try {
              return decodeEventLog({
                abi: curveAbi,
                data: log.data,
                topics: log.topics,
              }) as SoldEvent;
            } catch {
              return null;
            }
          })
          .filter((log): log is SoldEvent => log !== null);

        // Sold event
        for (const log of parsedLogs) {
          if (
            log.eventName === "Sold" &&
            log.args.seller.toLowerCase() === sellerAddress.toLowerCase()
          ) {
            return log.args.ethOut; // Return actual ETH/BNB received
          }
        }

        toast(`Attempt ${attempt + 1}: No matching Sold log yet`, {
          icon: "🔍",
        });
      }
    } catch (err) {
      console.error(`Attempt ${attempt + 1} failed:`, err);
    }

    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  toast.error("Failed to confirm sold amount after multiple attempts.");
  return null;
}
