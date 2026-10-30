import ky, { HTTPError, TimeoutError } from "ky";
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
  timeout: 25000,
  retry: {
    limit: 3,
    methods: ["get", "post", "put", "delete", "patch"],
    statusCodes: [408, 500, 502, 503, 504],
    retryOnTimeout: true,
    delay: (attemptCount) =>
      Math.min(1000 * Math.pow(2, attemptCount - 1), 4000),
  },
  hooks: {
    beforeError: [
      async ({ error }) => {
        if (error instanceof TimeoutError) {
          error.message =
            "The server took too long to respond. Please check your connection and try again.";
          return error;
        }

        if (error instanceof HTTPError) {
          const status = error.response?.status;
          if (status === 429) {
            error.message =
              "Too many requests. Please wait a moment and try again.";
            return error;
          }
          if (status === 502 || status === 503 || status === 504) {
            error.message =
              "Service is momentarily waking up. Please retry in a few seconds.";
            return error;
          }

          try {
            const rawBody = await error.response.clone().json();
            if (
              typeof rawBody === "object" &&
              rawBody !== null &&
              "message" in rawBody
            ) {
              const msg = Reflect.get(rawBody, "message");
              if (Array.isArray(msg)) {
                error.message = msg.join(", ");
              } else if (typeof msg === "string") {
                error.message = msg;
              }
            }
          } catch {
            // Keep default error message if response is not JSON
          }
        }

        return error;
      },
    ],
  },
});

export const limitSwapClient = createApiClient<KyggerTree>(limitSwapKy);

export * from "./types";
