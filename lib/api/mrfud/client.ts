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
  timeout: 15000,
  retry: {
    limit: 2,
    methods: ["get", "post", "put", "delete", "patch"],
    statusCodes: [408, 500, 502, 503, 504],
    retryOnTimeout: true,
    delay: (attemptCount) =>
      Math.min(1000 * Math.pow(2, attemptCount - 1), 4000),
  },
});

export const limitSwapClient = createApiClient<KyggerTree>(limitSwapKy);

export * from "./types";
