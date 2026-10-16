import { createConfig, cookieStorage, createStorage } from "wagmi";
import { http, fallback } from "viem";
import { bsc, bscTestnet } from "viem/chains";
import { CONSTANTS } from "@/web3/config/constants";
import { web3OnboardConnector } from "./web3OnboardConnector";

export const config = createConfig({
  chains: [bsc, bscTestnet],
  ssr: true,
  storage: createStorage({
    storage: cookieStorage,
  }),
  transports: {
    [bsc.id]: fallback([
      http("https://binance.llamarpc.com", { batch: true }),
      http("https://bsc-dataseed2.binance.org", { batch: true }),
      http("https://bsc-dataseed1.binance.org", { batch: true }),
      http(CONSTANTS.BSC_RPC_URL, { batch: true }),
    ]),
    [bscTestnet.id]: fallback([
      http("https://data-seed-prebsc-1-s1.binance.org:8545", { batch: true }),
      http("https://bsc-testnet-rpc.publicnode.com", { batch: true }),
      http("https://bsc-testnet.public.blastapi.io", { batch: true }),
    ]),
  },
  connectors: [web3OnboardConnector()],
});
