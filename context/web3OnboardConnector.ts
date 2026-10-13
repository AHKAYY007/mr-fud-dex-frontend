/* eslint-disable no-restricted-syntax, require-await -- Wagmi custom connector EIP-1193 bridging */
import { createConnector } from "@wagmi/core";
import { getAddress, numberToHex } from "viem";
import { onboard } from "./onboard.config";

/**
 * web3OnboardConnector
 *
 * A specialized Wagmi connector that integrates with Web3-Onboard.
 * Connects directly to the already-authenticated wallet provider from Web3-Onboard
 * without triggering redundant eth_requestAccounts or wallet_requestPermissions calls,
 * eliminating duplicate connection popups and race conditions.
 */
export function web3OnboardConnector() {
  return createConnector((config) => {
    let accountsChangedListener: ((accounts: string[]) => void) | undefined;
    let chainChangedListener: ((chain: string) => void) | undefined;
    let disconnectListener: (() => void) | undefined;

    return {
      id: "web3-onboard",
      name: "Web3-Onboard",
      type: "injected",

      async setup() {
        // Setup listener on client
      },

      async connect({ chainId } = {}) {
        const activeWallet = onboard.state.get().wallets[0];
        const provider: any =
          activeWallet?.provider ||
          (typeof window !== "undefined"
            ? (window as any).ethereum
            : undefined);

        if (!provider) {
          throw new Error("No wallet provider available from Web3-Onboard");
        }

        let accounts: `0x${string}`[] = [];
        if (activeWallet?.accounts?.length) {
          accounts = activeWallet.accounts.map((a) => getAddress(a.address));
        } else {
          // Silent eth_accounts lookup - NEVER prompts the user
          try {
            const rawAccounts = await provider.request({
              method: "eth_accounts",
            });
            if (Array.isArray(rawAccounts) && rawAccounts.length > 0) {
              accounts = rawAccounts.map((a: string) => getAddress(a));
            }
          } catch {
            // fallback
          }
        }

        let currentChainId = chainId;
        if (!currentChainId) {
          if (activeWallet?.chains?.[0]?.id) {
            currentChainId = parseInt(activeWallet.chains[0].id, 16);
          } else {
            try {
              const hexChain = await provider.request({
                method: "eth_chainId",
              });
              currentChainId = parseInt(hexChain, 16);
            } catch {
              currentChainId = 56;
            }
          }
        }

        // Attach EIP-1193 listeners if provider supports them
        if (provider.on) {
          if (!accountsChangedListener) {
            accountsChangedListener = this.onAccountsChanged.bind(this);
            provider.on("accountsChanged", accountsChangedListener);
          }

          if (!chainChangedListener) {
            chainChangedListener = this.onChainChanged.bind(this);
            provider.on("chainChanged", chainChangedListener);
          }

          if (!disconnectListener) {
            disconnectListener = this.onDisconnect.bind(this);
            provider.on("disconnect", disconnectListener);
          }
        }

        return {
          accounts: accounts as any,
          chainId: currentChainId,
        };
      },

      async disconnect() {
        const activeWallet = onboard.state.get().wallets[0];
        const provider: any =
          activeWallet?.provider ||
          (typeof window !== "undefined"
            ? (window as any).ethereum
            : undefined);

        if (provider?.removeListener) {
          if (accountsChangedListener) {
            provider.removeListener("accountsChanged", accountsChangedListener);
          }
          if (chainChangedListener) {
            provider.removeListener("chainChanged", chainChangedListener);
          }
          if (disconnectListener) {
            provider.removeListener("disconnect", disconnectListener);
          }
        }
        accountsChangedListener = undefined;
        chainChangedListener = undefined;
        disconnectListener = undefined;
      },

      async getAccounts() {
        const activeWallet = onboard.state.get().wallets[0];
        if (activeWallet?.accounts?.length) {
          return activeWallet.accounts.map((a) => getAddress(a.address));
        }
        const provider: any =
          activeWallet?.provider ||
          (typeof window !== "undefined"
            ? (window as any).ethereum
            : undefined);

        if (provider) {
          try {
            const rawAccounts = await provider.request({
              method: "eth_accounts",
            });
            if (Array.isArray(rawAccounts)) {
              return rawAccounts.map((a: string) => getAddress(a));
            }
          } catch {
            return [];
          }
        }
        return [];
      },

      async getChainId() {
        const activeWallet = onboard.state.get().wallets[0];
        if (activeWallet?.chains?.[0]?.id) {
          return parseInt(activeWallet.chains[0].id, 16);
        }
        const provider: any =
          activeWallet?.provider ||
          (typeof window !== "undefined"
            ? (window as any).ethereum
            : undefined);

        if (provider) {
          try {
            const hexChain = await provider.request({
              method: "eth_chainId",
            });
            return parseInt(hexChain, 16);
          } catch {
            return 56;
          }
        }
        return 56;
      },

      async getProvider() {
        const activeWallet = onboard.state.get().wallets[0];
        return (
          activeWallet?.provider ||
          (typeof window !== "undefined" ? (window as any).ethereum : undefined)
        );
      },

      async isAuthorized() {
        const activeWallet = onboard.state.get().wallets[0];
        if (activeWallet?.accounts?.length) return true;
        const provider: any =
          typeof window !== "undefined" ? (window as any).ethereum : undefined;
        if (provider) {
          try {
            const accounts = await provider.request({
              method: "eth_accounts",
            });
            return Array.isArray(accounts) && accounts.length > 0;
          } catch {
            return false;
          }
        }
        return false;
      },

      async switchChain({ chainId }) {
        const hexId = numberToHex(chainId);
        await onboard.setChain({ chainId: hexId });
        const chain = config.chains.find((c) => c.id === chainId);
        if (!chain) throw new Error(`Chain ${chainId} not configured`);
        return chain;
      },

      onAccountsChanged(accounts: string[]) {
        if (!accounts || accounts.length === 0) {
          config.emitter.emit("disconnect");
        } else {
          config.emitter.emit("change", {
            accounts: accounts.map((a) => getAddress(a)),
          });
        }
      },

      onChainChanged(chain: string) {
        config.emitter.emit("change", {
          chainId: parseInt(chain, 16),
        });
      },

      onDisconnect() {
        config.emitter.emit("disconnect");
      },
    };
  });
}
