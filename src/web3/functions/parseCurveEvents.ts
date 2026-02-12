import { JsonRpcProvider } from "ethers";
import {
  formatUnits,
  keccak256,
  toUtf8Bytes,
  AbiCoder,
} from "ethers";
import { toast } from "react-hot-toast";

const provider = new JsonRpcProvider(process.env.NEXT_PUBLIC_RPC_URL);
const abiCoder = new AbiCoder();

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
  txHash: string
): Promise<CurveCreatedPayload | null> {
  if (!txHash) return null;

  const curveCreatedTopic = keccak256(
    toUtf8Bytes("CurveCreated(address,address,address,uint256,uint256,bool)")
  );

  let receipt;
  for (let i = 0; i < 5; i++) {
    try {
      receipt = await provider.getTransactionReceipt(txHash);
      if (receipt?.logs?.length) break;
    } catch {}

    await new Promise((resolve) => setTimeout(resolve, 2 ** i * 3000));
  }

  if (!receipt?.logs?.length) {
    toast.error("CurveCreated event parsing failed.");
    return null;
  }

  for (const log of receipt.logs) {
    if (log.topics?.[0] !== curveCreatedTopic) continue;

    try {
      const curve = `0x${log.topics[1].slice(-40)}`;
      const token = `0x${log.topics[2].slice(-40)}`;
      const creator = `0x${log.topics[3].slice(-40)}`;

      const [totalSupply, migrationMcapEth, isAntiFud] = abiCoder.decode(
        ["uint256", "uint256", "bool"],
        log.data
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
      break;
    }
  }

  toast.error("CurveCreated event parsing failed.");
  return null;
}