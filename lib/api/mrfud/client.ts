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
    limit: 1,
    methods: ["get"],
    statusCodes: [408, 500, 502, 503, 504],
    delay: (attemptCount) => Math.min(300 * 2 ** (attemptCount - 1), 1000),
  },
});

export const limitSwapClient = createApiClient<KyggerTree>(limitSwapKy);

export * from "./types";
