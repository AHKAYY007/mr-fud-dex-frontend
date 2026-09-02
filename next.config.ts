import type { NextConfig } from "next";
import "./lib/env";

const nextConfig: NextConfig = {
  /* config options here */
  // typescript: {
  //   ignoreBuildErrors: false,
  //   tsconfigPath: "tsconfig.json",
  // },
  redirects() {
    return Promise.resolve([
      {
        source: "/",
        destination: "/home",
        permanent: true,
      },
    ]);
  },
  serverExternalPackages: [
    "@reown/appkit",
    "@reown/appkit-adapter-wagmi",
    "@reown/appkit-wallet-button",
    "@coinbase/cdp-sdk",
    "@base-org/account",
    "pino-pretty",
  ],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**", // Accept images from any HTTPS domain
      },
    ],
  },
};

export default nextConfig;
