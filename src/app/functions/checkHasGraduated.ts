import { createPublicClient, http } from "viem";
import { bsc } from "viem/chains";
import { parseAbiItem } from "viem";

const LP_MIGRATED_ABI = parseAbiItem(
  "function lpMigrated() external view returns (bool)"
);

  // uses default RPC
    // "https://bsc-mainnet.nodereal.io/v1/76fe10d22ab94317bceaa64fa2974ee0"

export async function checkHasGraduated(
  curveAddress: `0x${string}`
): Promise<boolean> {
  const client = createPublicClient({
    chain: bsc,
    transport: http(
      "https://misty-muddy-card.bsc.quiknode.pro/391201fa16c9c1f77f301098860acbe3858110df"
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
