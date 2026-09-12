import { init } from "@web3-onboard/react";
import injectedModule, { ProviderLabel } from "@web3-onboard/injected-wallets";
import walletConnectModule from "@web3-onboard/walletconnect";
import coinbaseModule from "@web3-onboard/coinbase";
import { env } from "@/lib/env";
import { CONSTANTS } from "@/web3/config/constants";
import logo2 from "@/public/mrfud logo2.png";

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

  const injected = injectedModule({
    displayUnavailable: [
      ProviderLabel.MetaMask,
      ProviderLabel.Trust,
      ProviderLabel.Binance,
      ProviderLabel.Coinbase,
      ProviderLabel.OKXWallet,
    ],
    sort: (wallets) => {
      const order = [
        ProviderLabel.MetaMask,
        ProviderLabel.Trust,
        ProviderLabel.Binance,
        "Coinbase",
        ProviderLabel.OKXWallet,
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

  return init({
    wallets: [injected, coinbase, walletConnect],
    chains: [
      {
        id: "0x38", // 56 in hex (BSC Mainnet)
        token: "BNB",
        label: "BNB Smart Chain",
        rpcUrl: CONSTANTS.BSC_RPC_URL,
        blockExplorerUrl: "https://bscscan.com",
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
      autoConnectLastWallet: true,
    },
  });
};

export const onboard = createOnboard();
