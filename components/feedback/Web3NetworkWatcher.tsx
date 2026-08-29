"use client";

import { useNetworkManager } from "@/web3/hooks/useNetworkManager";

/**
 * Web3NetworkWatcher:
 * Global mounted watcher inside WagmiProvider/QueryClientProvider that:
 * 1. Automatically prompts switch to BNB Smart Chain if connected to wrong chain
 * 2. Purges stale balance & quote cache on account switch
 * 3. Cleans up session cache gracefully on wallet disconnection
 */
export default function Web3NetworkWatcher() {
  useNetworkManager();
  return null;
}
