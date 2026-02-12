import { useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import { formatEther } from "viem";
import { toast } from "react-hot-toast";

export function useCurveBNBBalance(curveAddress: `0x${string}`) {
  const client = usePublicClient({ chainId: 56 }); // BSC Mainnet
  const [balance, setBalance] = useState<string>("0");

  useEffect(() => {
    if (!curveAddress || !client) return;

    const fetchBalance = async () => {
      try {
        const raw = await client.getBalance({ address: curveAddress });
        const formatted = formatEther(raw);
        setBalance(formatted);
       
      } catch (err) {
        console.error("Failed to fetch curve BNB balance:", err);
        setBalance("0");
        
      }
    };

    fetchBalance();
  }, [curveAddress, client]);

  return balance;
}
