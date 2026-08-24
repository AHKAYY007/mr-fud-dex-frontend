import { createPublicClient, http } from "viem";
import { bsc } from "viem/chains";
import { parseAbiItem } from "viem";
import { env } from "@/lib/env";

const LP_MIGRATED_ABI = parseAbiItem(
  "function lpMigrated() external view returns (bool)",
);

export async function checkHasGraduated(
  curveAddress: `0x${string}`,
): Promise<boolean> {
  const client = createPublicClient({
    chain: bsc,
    transport: http(env.NEXT_PUBLIC_RPC_URL),
  });
  try {
    const result = await client.readContract({
      address: curveAddress,
      abi: [LP_MIGRATED_ABI],
      functionName: "lpMigrated",
    });
    return typeof result === "boolean" ? result : Boolean(result);
  } catch (err) {
    console.error("Failed to check lpMigrated:", err);
    return false; // fallback
  }
}
