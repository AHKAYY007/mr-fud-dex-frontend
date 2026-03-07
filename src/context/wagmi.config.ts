import { cookieStorage, createStorage, http } from "@wagmi/core";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { bsc } from "@reown/appkit/networks";

export const projectId = process.env.NEXT_PUBLIC_PROJECT_ID;
const RPC = process.env.NEXT_PUBLIC_RPC_URL;

if (!projectId) {
  throw new Error("Project ID is not defined");
}

export const networks = [
  {
    ...bsc,
    transport: http(
      `${RPC}`
    ),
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
