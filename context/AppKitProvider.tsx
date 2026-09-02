"use client";

import logo2 from "@/public/mrfud logo2.png";
import { bsc } from "@reown/appkit/networks";
import { createAppKit } from "@reown/appkit/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode } from "react";
import { cookieToInitialState, WagmiProvider, type Config } from "wagmi";
import { projectId, wagmiAdapter } from "./wagmi.config";

// Set up queryClient
const queryClient = new QueryClient();

// Set up metadata
const metadata = {
  title: "MrFud.fun",
  name: "MrFud.fun",
  url: "https://mr-fud-five.vercel.app",
  description:
    "Launch and invest in tokens with MrFUD.fun—your fast, simple crypto launchpad.",
  icons: [logo2.src],
};

// Create the modal when projectId exists, or provide safe dummy for SSR/build
export const modal = createAppKit({
  adapters: [wagmiAdapter],
  projectId: projectId || "build-dummy-id",
  networks: [bsc],
  defaultNetwork: bsc,
  metadata: metadata,
  themeMode: "dark",
  themeVariables: {
    "--apkt-accent": "#00C3FE",
    "--apkt-color-mix": "#154A7E",
    "--apkt-color-mix-strength": 30,
    "--apkt-border-radius-master": "16px",
    "--apkt-font-family": "Inter, sans-serif",
  },
  featuredWalletIds: [
    "c57ca95b47569778a828d19178114f4db188b89b763c899ba0be274e97267d96", // MetaMask
    "4622a2b2d6af1c9844944291e5e7351a6aa24cd7b23099efac1b2fd875da31a0", // Trust Wallet
    "8a0ee50d1f22f6651afcae7eb4253e52a3310b90af5daef78a8c4929a9bb99d4", // Binance Wallet
    "d0ca99ff52b99abc48743dad0f7fc891e041be73574f7fac4afe5d4bb83845c8", // Coinbase Wallet
  ],
  features: {
    analytics: true,
  },
});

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

  const initialState = cookieToInitialState(
    wagmiAdapter.wagmiConfig as Config,
    cookieString,
  );

  return (
    <WagmiProvider
      config={wagmiAdapter.wagmiConfig as Config}
      initialState={initialState}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}

export default ContextProvider;
