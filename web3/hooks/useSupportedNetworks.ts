"use client";

import { useQuery } from "@tanstack/react-query";
import {
  limitSwapClient,
  type ChainConfigResponseDto,
} from "@/lib/api/mrfud/client";

export type SupportedChain = ChainConfigResponseDto;

export function useSupportedNetworks() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["supported-networks"],
    queryFn: async () => {
      const res = await limitSwapClient.get({
        path: "/networks/supported",
      });
      const json = await res.json();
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
      const result = await res.json();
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
