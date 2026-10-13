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
    limit: 4,
    methods: ["get", "post", "put", "delete", "patch"],
    statusCodes: [408, 429, 500, 502, 503, 504],
    retryOnTimeout: true,
    delay: (attemptCount) =>
      Math.min(2000 * Math.pow(2, attemptCount - 1), 16000),
  },
});

export const limitSwapClient = createApiClient<KyggerTree>(limitSwapKy);

export * from "./types";
