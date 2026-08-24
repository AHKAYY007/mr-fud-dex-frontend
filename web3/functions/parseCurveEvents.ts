import {
  createPublicClient,
  http,
  formatUnits,
  parseAbiItem,
  decodeAbiParameters,
  parseAbiParameters,
} from "viem";
import { toast } from "react-hot-toast";
import { env } from "@/lib/env";

const getClient = () =>
  createPublicClient({
    transport: http(env.NEXT_PUBLIC_RPC_URL),
  });

const curveCreatedEvent = parseAbiItem(
  "event CurveCreated(address indexed curve, address indexed token, address indexed creator, uint256 totalSupply, uint256 migrationMcapEth, bool isAntiFud)",
);

interface CurveCreatedPayload {
  curve: string;
  token: string;
  creator: string;
  totalSupply: string;
  migrationMcapEth: string;
  isAntiFud: boolean;
  txHash: string;
}

export async function parseCurveCreatedEvent(
  txHash: string,
): Promise<CurveCreatedPayload | null> {
  if (!txHash) return null;

  let receipt;
  for (let i = 0; i < 5; i++) {
    try {
      receipt = await getClient().getTransactionReceipt({
        hash: txHash as `0x${string}`,
      });
      if (receipt?.logs?.length) break;
    } catch {}

    await new Promise((resolve) => setTimeout(resolve, 2 ** i * 3000));
  }

  if (!receipt?.logs?.length) {
    toast.error("CurveCreated event parsing failed.");
    return null;
  }

  for (const log of receipt.logs) {
    try {
      // Topics: [0] event signature hash, [1] indexed curve, [2] indexed token, [3] indexed creator
      if (log.topics.length < 4) continue;

      const curve = `0x${log.topics[1]?.slice(-40)}`;
      const token = `0x${log.topics[2]?.slice(-40)}`;
      const creator = `0x${log.topics[3]?.slice(-40)}`;

      const [totalSupply, migrationMcapEth, isAntiFud] = decodeAbiParameters(
        parseAbiParameters("uint256, uint256, bool"),
        log.data,
      );

      toast.success("CurveCreated event parsed successfully.");

      return {
        curve,
        token,
        creator,
        totalSupply: formatUnits(totalSupply, 18),
        migrationMcapEth: formatUnits(migrationMcapEth, 18),
        isAntiFud,
        txHash,
      };
    } catch {
      continue;
    }
  }

  toast.error("CurveCreated event parsing failed.");
  return null;
}
