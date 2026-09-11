import { http, createConfig, cookieStorage, createStorage } from "wagmi";
import { bsc } from "viem/chains";
import { injected, walletConnect } from "wagmi/connectors";
import { env } from "@/lib/env";
import { CONSTANTS } from "@/web3/config/constants";
import { onboard } from "./onboard.config";

export const projectId = env.NEXT_PUBLIC_PROJECT_ID;

export const config = createConfig({
  chains: [bsc],
  ssr: true,
  storage: createStorage({
    storage: cookieStorage,
  }),
  transports: {
    [bsc.id]: http(CONSTANTS.BSC_RPC_URL),
  },
  connectors: [
    injected({
      target() {
        if (typeof window !== "undefined") {
          const activeWallet = onboard.state.get().wallets[0];
          if (activeWallet?.provider) {
            return {
              id: "onboard-active-wallet",
              name: activeWallet.label || "Connected Wallet",
              provider: activeWallet.provider,
            };
          }
          if (window.ethereum) {
            return {
              id: "injected",
              name: "Injected",
              provider: window.ethereum,
            };
          }
        }
        return undefined;
      },
      shimDisconnect: true,
    }),
    walletConnect({
      projectId,
      showQrModal: false, // Handled by Web3-Onboard
    }),
  ],
});
