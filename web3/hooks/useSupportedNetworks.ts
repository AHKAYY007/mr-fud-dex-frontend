"use client";

import { useQuery } from "@tanstack/react-query";
import { limitSwapClient } from "@/lib/api/mrfud/client";

export interface SupportedChain {
  chainId: number;
  name: string;
  openOceanSlug: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  rpcUrls: string[];
  blockExplorerUrls: string[];
}

interface SupportedNetworksResponse {
  chains: SupportedChain[];
}

interface ValidateChainResponse {
  supported: boolean;
  chain?: SupportedChain | null;
}

export function useSupportedNetworks() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["supported-networks"],
    queryFn: async () => {
      const res = await limitSwapClient.get({
        path: "/networks/supported",
      });
      const json: SupportedNetworksResponse = await res.json();
      return json.chains;
    },
    staleTime: 1000 * 60 * 10,
  });

  const validateChain = async (chainId: number) => {
    try {
      const res = await limitSwapClient.post({
        path: "/networks/validate",
        json: { chainId },
      });
      const result: ValidateChainResponse = await res.json();
      return result;
    } catch {
      return { supported: false, chain: null };
    }
  };

  return {
    chains: data || [],
    isLoading,
    error,
    validateChain,
  };
}
