"use client";

import { useEffect } from "react";
import { useAccount, useSwitchChain, useChainId } from "wagmi";
import toast from "react-hot-toast";

const BSC_CHAIN_IDS = {
  mainnet: 56,
  testnet: 97,
};

const useAutoSwitchChain = (target: "mainnet" | "testnet") => {
  const { isConnected } = useAccount();
  const currentChainId = useChainId();

  const { switchChain } = useSwitchChain({
    mutation: {
      onError: (error, variables) => {
        console.error(
          `Failed to switch to chain ${variables.chainId}:`,
          error.message,
        );
        toast.error(`Failed to switch network: ${error.message}`);
      },
      onSuccess: (data) => {
        toast.success(`Switched to ${data.name}`);
      },
    },
  });

  // Always override to mainnet, regardless of what `target` is
  const targetChainId = BSC_CHAIN_IDS.mainnet;

  useEffect(() => {
    if (!isConnected || !switchChain) return;

    if (currentChainId !== targetChainId) {
      switchChain({ chainId: targetChainId });
    }
  }, [isConnected, currentChainId, switchChain, targetChainId]);
};

export default useAutoSwitchChain;
