"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import {
  cookieToInitialState,
  WagmiProvider,
  useConnect,
  useDisconnect,
  useAccount,
} from "wagmi";
import { config } from "./wagmi.config";
import { onboard } from "./onboard.config";

// Backward-compatible modal object for all files calling modal.open()
export const modal = {
  open: async () => {
    try {
      await onboard.connectWallet();
    } catch (err) {
      console.error("Failed to connect wallet via onboard:", err);
    }
  },
  close: () => {
    // Web3-Onboard handles modal dismissal automatically
  },
};

const queryClient = new QueryClient();

// Component to synchronize Web3-Onboard wallet state with Wagmi
function Web3OnboardSync() {
  const { connectors, connectAsync } = useConnect();
  const { disconnectAsync } = useDisconnect();
  const { isConnected } = useAccount();

  useEffect(() => {
    const wallets$ = onboard.state.select("wallets");
    const subscription = wallets$.subscribe(async (wallets) => {
      const activeWallet = wallets[0];
      if (activeWallet) {
        if (!isConnected) {
          const injectedConnector = connectors.find((c) => c.id === "injected");
          if (injectedConnector) {
            try {
              await connectAsync({ connector: injectedConnector });
            } catch (e) {
              console.warn("Wagmi auto-sync connect warning:", e);
            }
          }
        }
      } else if (isConnected) {
        try {
          await disconnectAsync();
        } catch (e) {
          console.warn("Wagmi disconnect sync warning:", e);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [connectors, connectAsync, disconnectAsync, isConnected]);

  return null;
}

function ContextProvider({
  children,
  cookies,
}: {
  children: ReactNode;
  cookies?: string | null;
}) {
  const cookieString =
    cookies !== undefined
      ? cookies
      : typeof document !== "undefined"
        ? document.cookie
        : null;

  const initialState = cookieToInitialState(config, cookieString);

  return (
    <WagmiProvider config={config} initialState={initialState}>
      <QueryClientProvider client={queryClient}>
        <Web3OnboardSync />
        {children}
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export default ContextProvider;
