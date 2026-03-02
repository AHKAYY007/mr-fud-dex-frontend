import { cookieStorage, createStorage, http } from "@wagmi/core";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { bsc } from "@reown/appkit/networks";

export const projectId = process.env.NEXT_PUBLIC_PROJECT_ID;
const testnetRPC = process.env.NEXT_PUBLIC_TESTNET_RPC;

if (!projectId) {
  throw new Error("Project ID is not defined");
}

export const networks = [
  {
    ...bsc,
    transport: http(
      "https://bsc-mainnet.nodereal.io/v1/bb044d1bf71048a1b5c027868de7d74c"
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
