import { formatUnits, http, isAddress, createPublicClient } from "viem";
import type { Abi } from "viem";
import { bsc } from "viem/chains"; // use viem's chain definition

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

const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL!;
const client = createPublicClient({
  chain: bsc,
  transport: http(rpcUrl),
});

export async function getWalletBalances(
  wallets: string[],
  tokenAddress: `0x${string}`
): Promise<{ wallet: string; balance: number }[]> {
  const validWallets = wallets.filter((w) => isAddress(w));

  // fetch decimals once
  const decimals = await client.readContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: "decimals",
  });

  const balances: { wallet: string; balance: number }[] = [];

  for (const wallet of validWallets) {
    try {
      const raw = await client.readContract({
        address: tokenAddress,
        abi: ERC20_ABI,
        functionName: "balanceOf",
        args: [wallet],
      });

      const balance = formatUnits(raw as bigint, Number(decimals || 18));
      balances.push({ wallet, balance: parseFloat(balance) });
    } catch (err) {
      console.warn(`Failed to fetch balance for ${wallet}:`, err);
      balances.push({ wallet, balance: 0 });
    }
  }

  return balances;
}
