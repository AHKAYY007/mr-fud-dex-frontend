import { PublicClient, Log, decodeEventLog } from "viem";
import { toast } from "react-hot-toast";

// ABI fragments
const curveAbi = [
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "value", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Bought",
    inputs: [
      { name: "user", type: "address", indexed: false },
      { name: "forAmount", type: "uint256", indexed: false },
      { name: "daoAmount", type: "uint256", indexed: false },
    ],
  },
] as const;

type TransferEvent = {
  eventName: "Transfer";
  args: { from: `0x${string}`; to: `0x${string}`; value: bigint };
};

type BoughtEvent = {
  eventName: "Bought";
  args: { user: `0x${string}`; forAmount: bigint; daoAmount: bigint };
};

type DecodedEvent = TransferEvent | BoughtEvent;

export async function getBoughtAmountFromTx(
  curveAddress: `0x${string}`,
  txHash: `0x${string}`,
  buyerAddress: `0x${string}`,
  client: PublicClient,
): Promise<bigint | null> {
  const maxRetries = 20;
  const delayMs = 2000;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const receipt = await client.getTransactionReceipt({ hash: txHash });
      if (receipt && receipt.logs.length > 0) {
        const parsedLogs: DecodedEvent[] = receipt.logs
          .map((log: Log) => {
            try {
              return decodeEventLog({
                abi: curveAbi,
                data: log.data,
                topics: log.topics,
              }) as DecodedEvent;
            } catch {
              return null;
            }
          })
          .filter((log): log is DecodedEvent => log !== null);

        // Transfer event
        for (const log of parsedLogs) {
          if (
            log.eventName === "Transfer" &&
            log.args.to.toLowerCase() === buyerAddress.toLowerCase()
          ) {
            return log.args.value;
          }
        }

        // Bought event
        for (const log of parsedLogs) {
          if (
            log.eventName === "Bought" &&
            log.args.user.toLowerCase() === buyerAddress.toLowerCase()
          ) {
            return log.args.forAmount;
          }
        }

        toast(`Attempt ${attempt + 1}: No matching log yet`, { icon: "🔍" });
      }
    } catch (err) {
      console.error(`Attempt ${attempt + 1} failed:`, err);
    }

    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  toast.error("Failed to confirm bought amount after multiple attempts.");
  return null;
}
