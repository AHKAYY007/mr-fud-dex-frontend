/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useState, useEffect } from "react";
import { readContract } from "wagmi/actions";
import { formatUnits } from "viem";
import { config } from "@/context/wagmi.config";
import abi from "@/web3/ABIs/bonding-curve.json";

/**
 * React hook to fetch raised ETH from a bonding curve contract.
 *
 * @param curveAddress - The deployed bonding curve contract address
 * @returns { raisedEth, loading, error }
 */
export function useRaisedEth(curveAddress: `0x${string}`) {
  const [raisedEth, setRaisedEth] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchRaisedEth = async () => {
      try {
        setLoading(true);
        setError(null);

        const raisedEthRaw = await readContract(config, {
          address: curveAddress,
          abi,
          functionName: "raisedETH",
        });

        const eth = parseFloat(formatUnits(raisedEthRaw as bigint, 18));
        if (isMounted) setRaisedEth(eth);
        console.log("Raised eth", eth);
      } catch (err) {
        console.error("Failed to fetch raised ETH:", err);
        if (isMounted) setError("Failed to fetch raised ETH");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    if (curveAddress) {
      fetchRaisedEth();
      const interval = setInterval(fetchRaisedEth, 10000); // 10 seconds for live updates
      return () => {
        isMounted = false;
        clearInterval(interval);
      };
    }
  }, [curveAddress]);

  return { raisedEth, loading, error };
}
