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
      "https://misty-muddy-card.bsc.quiknode.pro/391201fa16c9c1f77f301098860acbe3858110df"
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
