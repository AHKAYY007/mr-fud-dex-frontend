import type { NextConfig } from "next";
import { env } from "./lib/env";

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  redirects() {
    return Promise.resolve([
      {
        source: "/",
        destination: "/home",
        permanent: true,
      },
    ]);
  },
  rewrites() {
    return [
      {
        source: "/api/limit-swap/:path*",
        destination: `${env.NEXT_PUBLIC_LIMIT_SWAP_BACKEND_URL}/:path*`,
      },
    ];
  },
  serverExternalPackages: [
    "@web3-onboard/core",
    "@web3-onboard/react",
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
  allowedDevOrigins: ["192.168.1.95"],
};

export default nextConfig;
