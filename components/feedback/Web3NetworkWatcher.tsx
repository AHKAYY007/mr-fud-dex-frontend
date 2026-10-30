"use client";

import { useEffect, useRef } from "react";
import { useAccount } from "wagmi";
import { useNetworkManager } from "@/web3/hooks/useNetworkManager";
import { useBackendAuth } from "@/web3/hooks/useBackendAuth";

/**
 * Web3NetworkWatcher:
 * Global mounted watcher inside WagmiProvider/QueryClientProvider that:
 * 1. Automatically prompts switch to BNB Smart Chain if connected to wrong chain
 * 2. Purges stale balance & quote cache on account switch
 * 3. Cleans up session cache gracefully on wallet disconnection
 * 4. Authenticates user session with backend immediately upon wallet connection
 */
export default function Web3NetworkWatcher() {
  useNetworkManager();

  const { isConnected, address } = useAccount();
  const { isAuthenticated, isLoadingSession, isAuthenticating, authenticate } =
    useBackendAuth();
  const attemptedAddressRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isConnected || !address) {
      attemptedAddressRef.current = null;
      return;
    }

    if (isAuthenticated || isLoadingSession || isAuthenticating) {
      return;
    }

    const normalized = address.toLowerCase();
    if (attemptedAddressRef.current === normalized) {
      return;
    }

    attemptedAddressRef.current = normalized;

    const timer = setTimeout(() => {
      void authenticate();
    }, 600);

    return () => clearTimeout(timer);
  }, [
    isConnected,
    address,
    isAuthenticated,
    isLoadingSession,
    isAuthenticating,
    authenticate,
  ]);

  return null;
}
