"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef } from "react";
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
      // Prompt any late-injected EIP-6963 wallet extensions to announce themselves
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("eip6963:requestProvider"));
      }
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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000, // 5s fresh cache to prevent excessive RPC calls on tab focus
      gcTime: 60_000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

// Component to synchronize Web3-Onboard wallet state with Wagmi
function Web3OnboardSync() {
  const { connectors, connectAsync } = useConnect();
  const { disconnectAsync } = useDisconnect();
  const { isConnected, address } = useAccount();
  const isInitialMount = useRef(true);
  const hadConnectedWallet = useRef(false);

  useEffect(() => {
    const wallets$ = onboard.state.select("wallets");
    const subscription = wallets$.subscribe(async (wallets) => {
      const activeWallet = wallets[0];
      const activeAccount = activeWallet?.accounts[0]?.address;

      if (activeWallet && activeAccount) {
        hadConnectedWallet.current = true;
        isInitialMount.current = false;

        // If not connected in Wagmi, or connected to a different account
        if (
          !isConnected ||
          (address && address.toLowerCase() !== activeAccount.toLowerCase())
        ) {
          const targetConnector =
            connectors.find((c) => c.id === "web3-onboard") || connectors[0];

          if (targetConnector) {
            try {
              await connectAsync({ connector: targetConnector });
            } catch (e) {
              console.warn("Wagmi auto-sync connect warning:", e);
            }
          }
        }
      } else {
        // Wallets array is empty
        if (isInitialMount.current) {
          // Onboard is still asynchronously restoring from storage on initial mount.
          // DO NOT disconnect Wagmi here!
          isInitialMount.current = false;
          return;
        }

        // Only disconnect Wagmi if Onboard previously had an active wallet in this session
        if (hadConnectedWallet.current && isConnected) {
          hadConnectedWallet.current = false;
          try {
            await disconnectAsync();
          } catch (e) {
            console.warn("Wagmi disconnect sync warning:", e);
          }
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
