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
import {
  ensureOnboardWalletModules,
  markUserConnectAttempt,
  onboard,
} from "./onboard.config";
import type { WalletState } from "@web3-onboard/core";
import { performBackendLogout } from "@/web3/hooks/useBackendAuth";

let userDisconnected = false;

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

export async function disconnectAllWallets() {
  userDisconnected = true;
  try {
    await performBackendLogout(queryClient);
  } catch (err) {
    console.warn("Backend logout failed on disconnect:", err);
  }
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
    userDisconnected = false;
    try {
      markUserConnectAttempt();
      // Prompt any late-injected EIP-6963 wallet extensions to announce themselves
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("eip6963:requestProvider"));
      }
      // Make sure wallet modules exist before the modal mounts, otherwise the
      // first open renders an empty "Available Wallets (0)" panel.
      ensureOnboardWalletModules();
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

// Component to synchronize Web3-Onboard wallet state with Wagmi
function Web3OnboardSync() {
  const { connectors, connectAsync } = useConnect();
  const { disconnectAsync } = useDisconnect();
  const { isConnected, address } = useAccount();
  const hadConnectedWallet = useRef(false);
  const connectingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const targetConnector =
      connectors.find((c) => c.id === "web3-onboard") || connectors[0];

    const connectWagmi = async () => {
      if (!targetConnector || connectingRef.current) return;
      connectingRef.current = true;
      try {
        await connectAsync({ connector: targetConnector });
      } catch (e) {
        console.warn("Wagmi auto-sync connect warning:", e);
      } finally {
        connectingRef.current = false;
      }
    };

    const sync = async (wallets: WalletState[]) => {
      if (cancelled) return;
      const activeWallet = wallets[0];
      const activeAccount = activeWallet?.accounts?.[0]?.address;

      if (activeWallet && activeAccount) {
        userDisconnected = false;
        hadConnectedWallet.current = true;
        if (
          !isConnected ||
          (address && address.toLowerCase() !== activeAccount.toLowerCase())
        ) {
          await connectWagmi();
        }
        return;
      }

      // Onboard can be empty even though an injected wallet is already
      // authorised (e.g. Trust Wallet restores after our initial read).
      // Only auto-reconnect when the user has not explicitly disconnected.
      if (!userDisconnected && typeof window !== "undefined") {
        type EthereumProvider = {
          request?: (args: { method: string }) => Promise<unknown>;
        };
        type EthereumWindow = Window & { ethereum?: EthereumProvider };
        const injected = (window as EthereumWindow).ethereum;
        if (injected?.request) {
          try {
            const accounts = await injected.request({ method: "eth_accounts" });
            if (Array.isArray(accounts) && accounts.length > 0) {
              hadConnectedWallet.current = true;
              if (!isConnected) await connectWagmi();
              return;
            }
          } catch {
            // Ignore providers that reject eth_accounts.
          }
        }
      }

      if (hadConnectedWallet.current && isConnected) {
        hadConnectedWallet.current = false;
        try {
          await disconnectAsync();
        } catch (e) {
          console.warn("Wagmi disconnect sync warning:", e);
        }
      }
    };

    // Read the current state on mount: restored onboard wallets do not always
    // emit to a new subscriber immediately.
    void sync(onboard.state.get().wallets);
    const subscription = onboard.state
      .select("wallets")
      .subscribe((wallets) => {
        void sync(wallets);
      });
    const retryTimer = window.setTimeout(() => {
      void sync(onboard.state.get().wallets);
    }, 1_200);

    return () => {
      cancelled = true;
      window.clearTimeout(retryTimer);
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
