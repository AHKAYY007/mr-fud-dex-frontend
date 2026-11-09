import ky, { HTTPError, TimeoutError } from "ky";
import { createApiClient } from "kygger";
import { z } from "zod";
import { env } from "@/lib/env";
import type { KyggerTree } from "./types";

const apiErrorSchema = z.object({
  message: z.union([z.string(), z.array(z.string())]).optional(),
});

export async function readApiErrorMessage(
  response: Response,
  fallback: string,
) {
  const body = await response.json().catch(() => undefined);
  const parsed = apiErrorSchema.safeParse(body);
  if (!parsed.success) return fallback;
  const { message } = parsed.data;
  if (Array.isArray(message)) {
    return message.join(", ") || fallback;
  }
  return message?.trim() || fallback;
}

/** The upstream HTTP status behind a ky failure, when there is one. */
export function getHttpStatus(error: unknown) {
  return error instanceof HTTPError ? error.response.status : undefined;
}

export type ServerWakeListener = (isWaking: boolean) => void;
const wakeListeners = new Set<ServerWakeListener>();
let activeWakeCount = 0;

export function subscribeServerWake(listener: ServerWakeListener) {
  wakeListeners.add(listener);
  listener(activeWakeCount > 0);
  return () => {
    wakeListeners.delete(listener);
  };
}

export function isServerWaking() {
  return activeWakeCount > 0;
}

function notifyWakeState(waking: boolean) {
  for (const listener of wakeListeners) {
    try {
      listener(waking);
    } catch {
      // Ignore listener errors
    }
  }
}

function markWakeStart() {
  activeWakeCount += 1;
  if (activeWakeCount === 1) {
    notifyWakeState(true);
  }
}

function markWakeEnd() {
  if (activeWakeCount > 0) {
    activeWakeCount -= 1;
    if (activeWakeCount === 0) {
      notifyWakeState(false);
    }
  }
}

const WAKE_STATUS_CODES = new Set([502, 503, 504]);

function isWakeRelatedError(error: unknown) {
  if (error instanceof HTTPError && error.response) {
    return WAKE_STATUS_CODES.has(error.response.status);
  }
  if (error instanceof TimeoutError) {
    return true;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("network error") ||
      msg.includes("failed to fetch") ||
      msg.includes("bad gateway") ||
      msg.includes("gateway timeout") ||
      msg.includes("service unavailable")
    );
  }
  return false;
}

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
    limit: 6,
    methods: ["get", "post", "put", "delete", "patch"],
    statusCodes: [408, 500, 502, 503, 504],
    retryOnTimeout: true,
    delay: (attemptCount) => {
      const baseDelay = Math.min(1000 * Math.pow(1.8, attemptCount - 1), 5000);
      const jitter = Math.floor(Math.random() * 250);
      return baseDelay + jitter;
    },
  },
  hooks: {
    beforeRetry: [
      ({ error }) => {
        if (isWakeRelatedError(error)) {
          markWakeStart();
        }
      },
    ],
    afterResponse: [
      () => {
        if (activeWakeCount > 0) {
          activeWakeCount = 0;
          notifyWakeState(false);
        }
      },
    ],
    beforeError: [
      async ({ error }) => {
        markWakeEnd();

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
                return error;
              }
              if (typeof msg === "string" && msg.trim().length > 0) {
                error.message = msg;
                return error;
              }
            }
          } catch {
            // Keep status fallback if response is not JSON
          }

          if (status === 502 || status === 503 || status === 504) {
            error.message =
              "The server is taking longer than expected to respond. Please try again in a few moments.";
            return error;
          }
        }

        return error;
      },
    ],
  },
});

export const limitSwapClient = createApiClient<KyggerTree>(limitSwapKy);

let pingPromise: Promise<boolean> | null = null;
let lastPingTime = 0;
const PING_DEBOUNCE_MS = 15000;

export async function pingBackend() {
  const now = Date.now();
  if (now - lastPingTime < PING_DEBOUNCE_MS) {
    return true;
  }
  if (pingPromise) {
    return await pingPromise;
  }

  pingPromise = (async () => {
    try {
      await limitSwapKy.get("", {
        timeout: 30000,
        retry: {
          limit: 3,
          delay: (attempt) => Math.min(1000 * Math.pow(2, attempt - 1), 4000),
        },
      });
      lastPingTime = Date.now();
      return true;
    } catch {
      return false;
    } finally {
      pingPromise = null;
    }
  })();

  return await pingPromise;
}

export * from "./types";
