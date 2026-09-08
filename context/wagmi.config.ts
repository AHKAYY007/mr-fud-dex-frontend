import { http, createConfig, cookieStorage, createStorage } from "wagmi";
import { bsc } from "viem/chains";
import { injected, walletConnect } from "wagmi/connectors";
import { env } from "@/lib/env";

export const projectId = env.NEXT_PUBLIC_PROJECT_ID;

export const config = createConfig({
  chains: [bsc],
  ssr: true,
  storage: createStorage({
    storage: cookieStorage,
  }),
  transports: {
    [bsc.id]: http(env.NEXT_PUBLIC_RPC_URL),
  },
  connectors: [
    injected(),
    walletConnect({
      projectId,
      showQrModal: false, // Handled by Web3-Onboard
    }),
  ],
});
