import { formatUnits, http, isAddress, createPublicClient } from "viem";
import type { Abi } from "viem";
import { bsc } from "viem/chains"; // use viem's chain definition
import { env } from "@/lib/env";

// Minimal ERC20 ABI
const ERC20_ABI: Abi = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint8" }],
  },
];

const client = createPublicClient({
  chain: bsc,
  transport: http(env.NEXT_PUBLIC_RPC_URL),
});

export async function getWalletBalances(
  wallets: string[],
  tokenAddress: `0x${string}`,
): Promise<{ wallet: string; balance: number }[]> {
  const validWallets = wallets.filter((w): w is `0x${string}` => isAddress(w));

  if (validWallets.length === 0) return [];

  try {
    // fetch decimals once
    const decimals = await client.readContract({
      address: tokenAddress,
      abi: ERC20_ABI,
      functionName: "decimals",
    });

    const calls = validWallets.map((wallet) => ({
      address: tokenAddress,
      abi: ERC20_ABI,
      functionName: "balanceOf",
      args: [wallet],
    }));

    const results = await client.multicall({
      contracts: calls,
    });

    return validWallets.map((wallet, index) => {
      const res = results[index];
      const rawBalance =
        res.status === "success" && typeof res.result === "bigint"
          ? res.result
          : BigInt(0);
      const balance = formatUnits(rawBalance, Number(decimals || 18));
      return { wallet, balance: parseFloat(balance) };
    });
  } catch (err) {
    console.error("Failed to fetch wallet balances using multicall:", err);
    // Fallback if multicall fails (though unlikely on BSC)
    return validWallets.map((wallet) => ({ wallet, balance: 0 }));
  }
}
