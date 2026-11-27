/* eslint-disable no-restricted-syntax, require-await -- EIP-1193 custom injected wallet inspection and SSR mock */
import { init } from "@web3-onboard/react";
import injectedModule, { ProviderLabel } from "@web3-onboard/injected-wallets";
import type { InjectedWalletModule } from "@web3-onboard/injected-wallets/dist/types";
import walletConnectModule from "@web3-onboard/walletconnect";
import coinbaseModule from "@web3-onboard/coinbase";
import { env } from "@/lib/env";
import { CONSTANTS } from "@/web3/config/constants";
import logo2 from "@/public/mrfud logo2.png";

let onboardWalletInits:
  | Parameters<
      ReturnType<typeof init>["state"]["actions"]["setWalletModules"]
    >[0]
  | null = null;

let fullWalletModulesApplied = false;
let userConnectAttempted = false;

/**
 * Swap in the full curated wallet module list (install-only entries included).
 * Native autoConnectLastWallet boots web3-onboard with the short module list so
 * a failed silent reconnect takes its clean "wallet not found" exit instead of
 * getting stuck on an unavailable wallet.
 */
export function ensureOnboardWalletModules() {
  if (typeof window === "undefined" || !onboardWalletInits) return;
  if (fullWalletModulesApplied) return;
  try {
    onboard.state.actions.setWalletModules(onboardWalletInits);
    fullWalletModulesApplied = true;
  } catch (err) {
    console.warn("Failed to preload wallet modules:", err);
  }
}

export function markUserConnectAttempt() {
  userConnectAttempted = true;
}

// Dedicated, collision-resistant custom injected wallet modules.
// Handles multi-wallet extension environments (e.g. Trust Wallet + MetaMask co-existing)
// and prevents otherProviderFlagsExist from incorrectly rejecting MetaMask or missing Trust Wallet.
const metamaskCustom: InjectedWalletModule = {
  label: ProviderLabel.MetaMask,
  injectedNamespace: "ethereum" as any,
  checkProviderIdentity: ({ provider }) => {
    if (typeof window === "undefined") return false;
    const eth = (window as any).ethereum;
    if (eth?.providers?.length) {
      return eth.providers.some(
        (p: any) => p.isMetaMask && !p.isTrust && !p.isTokenPocket,
      );
    }
    return Boolean(
      (provider?.isMetaMask && !provider?.isTrust) ||
      (eth?.isMetaMask && !eth?.isTrust),
    );
  },
  getIcon: async () =>
    (await import("@web3-onboard/injected-wallets/dist/icons/metamask.js"))
      .default,
  getInterface: async () => {
    let provider: any = undefined;
    if (typeof window !== "undefined") {
      const eth = (window as any).ethereum;
      if (eth?.providers?.length) {
        provider = eth.providers.find(
          (p: any) => p.isMetaMask && !p.isTrust && !p.isTokenPocket,
        );
      }
      if (!provider && eth?.isMetaMask && !eth?.isTrust) {
        provider = eth;
      }
      if (!provider && eth?.isMetaMask) {
        provider = eth;
      }
    }
    return { provider: provider || (window as any).ethereum };
  },
  platforms: ["all"],
  externalUrl: "https://metamask.io/download/",
};

const trustCustom: InjectedWalletModule = {
  label: ProviderLabel.Trust,
  injectedNamespace: "trustwallet" as any,
  checkProviderIdentity: ({ provider }) => {
    if (typeof window === "undefined") return false;
    const tw = (window as any).trustwallet;
    if (tw?.ethereum || tw?.request) return true;
    const eth = (window as any).ethereum;
    if (eth?.providers?.length) {
      return eth.providers.some((p: any) => p.isTrust);
    }
    return Boolean(provider?.isTrust || eth?.isTrust);
  },
  getIcon: async () =>
    (await import("@web3-onboard/injected-wallets/dist/icons/trust.js"))
      .default,
  getInterface: async () => {
    let provider: any = undefined;
    if (typeof window !== "undefined") {
      const tw = (window as any).trustwallet;
      if (tw?.ethereum) provider = tw.ethereum;
      else if (tw?.request) provider = tw;
      const eth = (window as any).ethereum;
      if (!provider && eth?.providers?.length) {
        provider = eth.providers.find((p: any) => p.isTrust);
      }
      if (!provider && eth?.isTrust) {
        provider = eth;
      }
    }
    return { provider: provider || (window as any).ethereum };
  },
  platforms: ["all"],
  externalUrl: "https://trustwallet.com/browser-extension",
};

// Generic fallback for browsers that expose an injected provider without a
// recognised wallet flag (or announce it late). Known wallets keep their own
// branded entries so this only appears when nothing else matches.
const browserWallet: InjectedWalletModule = {
  label: "Browser Wallet",
  injectedNamespace: "ethereum" as any,
  checkProviderIdentity: ({ provider }) => {
    if (typeof window === "undefined") return false;
    const eth = (window as any).ethereum;
    const source = provider || eth;
    if (!source) return false;

    const hasKnownFlag = (p: any) =>
      Boolean(
        p?.isMetaMask ||
        p?.isTrust ||
        p?.isCoinbaseWallet ||
        p?.isBraveWallet ||
        p?.isRabby ||
        p?.isOkxWallet ||
        p?.isTokenPocket ||
        p?.isBinance ||
        p?.isBitKeep ||
        p?.isMathWallet,
      );

    if (Array.isArray(eth?.providers)) {
      return eth.providers.some((p: any) => !hasKnownFlag(p));
    }
    return !hasKnownFlag(source);
  },
  getIcon: async () =>
    (await import("@web3-onboard/injected-wallets/dist/icons/detected.js"))
      .default,
  getInterface: async () => {
    const provider =
      (typeof window !== "undefined" && (window as any).ethereum) || undefined;
    return { provider };
  },
  platforms: ["all"],
};

const createOnboard = () => {
  if (typeof window === "undefined") {
    /* eslint-disable no-restricted-syntax, require-await -- SSR mock object for Web3-Onboard */
    return {
      state: {
        get: () => ({ wallets: [] }),
        select: () => ({
          subscribe: () => ({ unsubscribe: () => {} }),
        }),
      },
      connectWallet: async () => [],
      disconnectWallet: async () => [],
    } as unknown as ReturnType<typeof init>;
    /* eslint-enable no-restricted-syntax, require-await */
  }

  // Plain injected module: only reports actually detectable providers, so a
  // silent reconnect to a non-installed wallet fails with a clean "not found".
  const naturalInjected = injectedModule();

  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  // Curated module for the manual connect modal: surfaces the common wallets
  // on desktop even when their extension is not detected. On mobile, hide
  // unavailable extension wallets so users go straight to WalletConnect.
  const curatedInjected = injectedModule({
    custom: [metamaskCustom, trustCustom, browserWallet],
    ...(isMobile
      ? {}
      : {
          displayUnavailable: [
            ProviderLabel.MetaMask,
            ProviderLabel.Trust,
            ProviderLabel.Binance,
            ProviderLabel.OKXWallet,
            ProviderLabel.Brave,
            ProviderLabel.Rabby,
            ProviderLabel.TokenPocket,
            ProviderLabel.Bitget,
            ProviderLabel.SafePal,
            ProviderLabel.OneKey,
            ProviderLabel.Rainbow,
          ],
        }),
    sort: (wallets) => {
      const order = [
        ProviderLabel.MetaMask,
        ProviderLabel.Trust,
        ProviderLabel.Binance,
        "Coinbase",
        ProviderLabel.OKXWallet,
        ProviderLabel.Brave,
        ProviderLabel.Rabby,
        ProviderLabel.TokenPocket,
        ProviderLabel.Bitget,
        ProviderLabel.SafePal,
        ProviderLabel.OneKey,
        ProviderLabel.Rainbow,
      ];
      return wallets.sort((a, b) => {
        const aIndex = order.findIndex((name) =>
          a.label.toLowerCase().includes(name.toLowerCase()),
        );
        const bIndex = order.findIndex((name) =>
          b.label.toLowerCase().includes(name.toLowerCase()),
        );
        if (aIndex === -1 && bIndex === -1) return 0;
        if (aIndex === -1) return 1;
        if (bIndex === -1) return -1;
        return aIndex - bIndex;
      });
    },
  });

  const coinbase = coinbaseModule({
    darkMode: true,
  });

  const walletConnect = walletConnectModule({
    projectId: env.NEXT_PUBLIC_PROJECT_ID,
    dappUrl: env.NEXT_PUBLIC_URL || "https://mr-fud-five.vercel.app",
  });

  // Boot list: only wallets that can be genuinely detected, so the native
  // silent reconnect (autoConnectLastWallet) never "finds" a wallet it cannot
  // get an interface for. The full curated list is swapped in shortly after.
  const walletInits = [
    naturalInjected,
    ...(isMobile ? [] : [coinbase]),
    walletConnect,
  ];
  const fullWalletInits = [
    curatedInjected,
    ...(isMobile ? [] : [coinbase]),
    walletConnect,
  ];
  const instance = init({
    wallets: walletInits,
    chains: [
      {
        id: "0x38", // 56 in hex (BSC Mainnet)
        token: "BNB",
        label: "BNB Smart Chain",
        rpcUrl: CONSTANTS.BSC_RPC_URL,
        blockExplorerUrl: "https://bscscan.com",
      },
      {
        id: "0x61", // 97 in hex (BSC Testnet)
        token: "tBNB",
        label: "BNB Smart Chain Testnet",
        rpcUrl: "https://data-seed-prebsc-1-s1.binance.org:8545",
        blockExplorerUrl: "https://testnet.bscscan.com",
      },
    ],
    appMetadata: {
      name: "MrFud.fun",
      icon: logo2.src,
      logo: logo2.src,
      description:
        "Launch and invest in tokens with MrFUD.fun—your fast, simple crypto launchpad.",
      recommendedInjectedWallets: [
        { name: "MetaMask", url: "https://metamask.io" },
        { name: "Trust Wallet", url: "https://trustwallet.com" },
        { name: "Binance Wallet", url: "https://www.binance.com" },
        { name: "Coinbase Wallet", url: "https://www.coinbase.com/wallet" },
        { name: "OKX Wallet", url: "https://www.okx.com/web3" },
      ],
    },
    theme: {
      "--w3o-background-color": "#061325",
      "--w3o-foreground-color": "#0a1e38",
      "--w3o-text-color": "#ffffff",
      "--w3o-border-color": "#154A7E",
      "--w3o-action-color": "#00C3FE",
      "--w3o-border-radius": "12px",
      "--w3o-font-family": "Inter, sans-serif",
    },
    accountCenter: {
      desktop: {
        enabled: false,
      },
      mobile: {
        enabled: false,
      },
    },
    connect: {
      // Keep native silent reconnect (restores WalletConnect sessions after a
      // refresh). It boots against the short module list, so an unavailable
      // last wallet fails with a clean "not found" instead of leaving the
      // hidden connect modal stuck. A watchdog below cleans up any stray
      // attempt (e.g. a stale WalletConnect session) by clicking the modal's
      // own close control.
      autoConnectLastWallet: true,
    },
  });

  onboardWalletInits = fullWalletInits;
  return instance;
};

export const onboard = createOnboard();

// Web3-Onboard lazily initializes wallet modules on the first connect. The
// connect modal captures that list when it mounts. Swap the full list in only
// after the silent reconnect's module-scan window (it scans ~50ms after load)
// has passed, and keep a fallback path for fast manual opens.
const SHORT_MODULES_WINDOW_MS = 250;
if (typeof window !== "undefined") {
  window.setTimeout(ensureOnboardWalletModules, SHORT_MODULES_WINDOW_MS);
}

// Watchdog: if a wallet restore was attempted silently (last_connected_wallet
// exists) but still has not produced a wallet after the restore window, any
// hidden connect modal it left behind can be destroyed by clicking the modal's
// own close control from inside its shadow root. Clicking the ".background"
// backdrop (or ".close-button") triggers onboard's internal close(), which
// writes inProgress:false and unmounts the component — the next manual open
// then lists all wallets. Skipped when the user already tried to connect.
const LAST_CONNECTED_KEY = "onboard.js:last_connected_wallet";
const STUCK_RESTORE_DELAY_MS = 6000;

function readPersistedWalletHint() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_CONNECTED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const labels: string[] = Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === "string")
      : [];
    return labels[0] || null;
  } catch {
    return null;
  }
}

function closeStuckConnectModal() {
  const host = document.querySelector("onboard-v2");
  const shadow = host?.shadowRoot;
  if (!shadow) return false;
  const target =
    shadow.querySelector<HTMLElement>(".background") ??
    shadow.querySelector<HTMLElement>(".close-button");
  if (!target) return false;
  target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  return true;
}

if (typeof window !== "undefined") {
  window.setTimeout(() => {
    if (userConnectAttempted) return;
    if (!readPersistedWalletHint()) return;
    if (onboard.state.get().wallets.length > 0) return;
    closeStuckConnectModal();
  }, STUCK_RESTORE_DELAY_MS);
}
