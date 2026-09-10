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

export async function disconnectAllWallets() {
  try {
    const connectedWallets = onboard.state.get().wallets;
    await Promise.all(
      connectedWallets.map((wallet) =>
        onboard.disconnectWallet({ label: wallet.label }),
      ),
    );
  } catch (err) {
    console.error("Failed to disconnect wallet via onboard:", err);
  }
}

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
  disconnect: disconnectAllWallets,
};

const queryClient = new QueryClient();

// Component to synchronize Web3-Onboard wallet state with Wagmi
function Web3OnboardSync() {
  const { connectors, connectAsync } = useConnect();
  const { disconnectAsync } = useDisconnect();
  const { isConnected, address } = useAccount();

  useEffect(() => {
    const wallets$ = onboard.state.select("wallets");
    const subscription = wallets$.subscribe(async (wallets) => {
      const activeWallet = wallets[0];
      const activeAccount = activeWallet?.accounts[0]?.address;

      if (activeWallet && activeAccount) {
        // If not connected in Wagmi, or connected to a different account
        if (
          !isConnected ||
          (address && address.toLowerCase() !== activeAccount.toLowerCase())
        ) {
          const targetConnector =
            connectors.find(
              (c) =>
                c.id === "onboard-active-wallet" ||
                c.name === activeWallet.label ||
                c.id === "injected",
            ) || connectors[0];

          if (targetConnector) {
            try {
              if (isConnected) {
                await disconnectAsync();
              }
              await connectAsync({ connector: targetConnector });
            } catch (e) {
              console.warn("Wagmi auto-sync connect warning:", e);
            }
          }
        }
      } else if (isConnected && !activeWallet) {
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
  }, [connectors, connectAsync, disconnectAsync, isConnected, address]);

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
