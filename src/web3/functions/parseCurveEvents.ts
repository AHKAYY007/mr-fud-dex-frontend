import { JsonRpcProvider } from "ethers";
import { Interface, formatUnits } from "ethers";
import CurveFactoryABI from "@/web3/ABIs/curve-factory-contract-abi.json";

const provider = new JsonRpcProvider(process.env.NEXT_PUBLIC_RPC_URL);

export async function parseCurveCreatedEvent(txHash: string) {
  try {
    const receipt = await provider.getTransactionReceipt(txHash);

    if (!receipt || !receipt.logs) {
      throw new Error("Transaction receipt or logs not found.");
    }

    const iface = new Interface(CurveFactoryABI);

    for (const log of receipt.logs) {
      let parsedLog: ReturnType<typeof iface.parseLog> | null = null;

      try {
        parsedLog = iface.parseLog(log);
      } catch {
        // Not a matching event, skip
        continue;
      }

      if (parsedLog && parsedLog.name === "CurveCreated") {
        const { curve, token, creator, totalSupply, migrationMcapEth } =
          parsedLog.args;

        const payload = {
          curve,
          token,
          creator,
          totalSupply: formatUnits(totalSupply, 18),
          migrationMcapEth: formatUnits(migrationMcapEth, 18),
          txHash,
        };

        console.log("Parsed CurveCreated event:", payload);
        return payload;
      }
    }

    throw new Error("CurveCreated event not found in logs.");
  } catch (error) {
    console.error("Error parsing CurveCreated event:", error);
    throw error;
  }
}
