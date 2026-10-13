import { createConfig, cookieStorage, createStorage } from "wagmi";
import { http, fallback } from "viem";
import { bsc } from "viem/chains";
import { CONSTANTS } from "@/web3/config/constants";
import { web3OnboardConnector } from "./web3OnboardConnector";

export const config = createConfig({
  chains: [bsc],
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
  },
  connectors: [web3OnboardConnector()],
});
