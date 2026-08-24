import { cookieStorage, createStorage, http } from "@wagmi/core";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { bsc } from "@reown/appkit/networks";
import { env } from "@/lib/env";

export const projectId = env.NEXT_PUBLIC_PROJECT_ID;

export const networks = [
  {
    ...bsc,
    transport: http(env.NEXT_PUBLIC_RPC_URL),
  },
];

export const wagmiAdapter = new WagmiAdapter({
  storage: createStorage({
    storage: cookieStorage,
  }),
  ssr: true,
  projectId,
  networks,
});

export const config = wagmiAdapter.wagmiConfig;
