import { createPublicClient, http } from "viem";
import { bsc } from "viem/chains";
import { parseAbiItem } from "viem";

const LP_MIGRATED_ABI = parseAbiItem(
  "function lpMigrated() external view returns (bool)"
);

const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL;

  // uses default RPC
    // "https://bsc-mainnet.nodereal.io/v1/76fe10d22ab94317bceaa64fa2974ee0"

export async function checkHasGraduated(
  curveAddress: `0x${string}`
): Promise<boolean> {
  const client = createPublicClient({
    chain: bsc,
    transport: http(
      `${RPC_URL}`
    ),
      });
  try {
    const result = await client.readContract({
      address: curveAddress,
      abi: [LP_MIGRATED_ABI],
      functionName: "lpMigrated",
    });
    return result as boolean;
  } catch (err) {
    console.error("Failed to check lpMigrated:", err);
    return false; // fallback
  }
}
