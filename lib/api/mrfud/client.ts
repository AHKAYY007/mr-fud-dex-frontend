import ky from "ky";
import { createApiClient } from "kygger";
import { env } from "@/lib/env";
import type { KyggerTree } from "./types";

export const limitSwapKy = ky.create({
  prefix:
    typeof window !== "undefined"
      ? "/api/limit-swap"
      : env.NEXT_PUBLIC_LIMIT_SWAP_BACKEND_URL,
  credentials: "include",
  headers: {
    Accept: "application/json",
  },
  timeout: 30000,
  retry: {
    limit: 2,
    methods: ["get"],
    statusCodes: [408, 413, 429, 500, 502, 503, 504],
    delay: (attemptCount) => Math.min(500 * 2 ** (attemptCount - 1), 3000),
  },
});

export const limitSwapClient = createApiClient<KyggerTree>(limitSwapKy);

export * from "./types";
