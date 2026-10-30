"use client";

import { useCallback, useState } from "react";
import { useAccount, useSignMessage } from "wagmi";
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { getAddress } from "viem";
import {
  limitSwapClient,
  limitSwapKy,
  type AuthSessionResponseDto,
} from "@/lib/api/mrfud/client";
import toast from "react-hot-toast";

export type SessionData = AuthSessionResponseDto;

export function useBackendAuth() {
  const { address, chainId, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const queryClient = useQueryClient();

  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const {
    data: session,
    isLoading: isLoadingSession,
    refetch: refetchSession,
  } = useQuery<SessionData | null>({
    queryKey: ["backend-auth-session", address],
    queryFn: async () => {
      if (!isConnected || !address) return null;
      try {
        const res = await limitSwapClient.get({
          path: "/auth/session",
        });
        const data = await res.json();
        return data;
      } catch {
        return null;
      }
    },
    enabled: Boolean(isConnected && address),
    staleTime: 1000 * 60 * 5,
  });

  const isAuthenticated = Boolean(session);

  const authenticate = useCallback(async () => {
    if (!isConnected || !address) {
      toast.error("Please connect your wallet first.");
      return false;
    }

    setIsAuthenticating(true);
    try {
      const challengeRes = await limitSwapClient.post({
        path: "/auth/challenge",
        json: {
          address: getAddress(address),
          chainId: chainId || 56,
          domain: window.location.host,
          uri: window.location.origin,
        },
      });

      const challengeData = await challengeRes.json();
      const messageToSign = challengeData.message;

      if (!messageToSign) {
        throw new Error("Failed to obtain challenge message from server.");
      }

      const signature = await signMessageAsync({ message: messageToSign });

      await limitSwapClient.post({
        path: "/auth/verify",
        json: {
          message: messageToSign,
          signature,
        },
      });

      await queryClient.invalidateQueries({
        queryKey: ["backend-auth-session"],
      });
      toast.success("Wallet authenticated with Limit Swap backend!");
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.toLowerCase().includes("user rejected") ||
        msg.toLowerCase().includes("rejected")
      ) {
        toast.error("Signature request was rejected.");
      } else {
        toast.error(`Authentication failed: ${msg}`);
      }
      return false;
    } finally {
      setIsAuthenticating(false);
    }
  }, [isConnected, address, chainId, signMessageAsync, queryClient]);

  const signOut = useCallback(async () => {
    await performBackendLogout(queryClient, address);
  }, [queryClient, address]);

  return {
    isAuthenticated,
    isLoadingSession,
    isAuthenticating,
    session: session ?? null,
    authenticate,
    checkSession: refetchSession,
    signOut,
  };
}

export async function performBackendLogout(
  queryClient?: QueryClient,
  address?: string,
) {
  try {
    await limitSwapClient.delete({ path: "/auth/signout" });
  } catch {
    try {
      await limitSwapKy.post("auth/logout");
    } catch {
      // ignore
    }
  } finally {
    if (typeof document !== "undefined") {
      document.cookie =
        "connect.sid=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    }
    if (queryClient) {
      if (address) {
        queryClient.setQueryData(["backend-auth-session", address], null);
      }
      queryClient.invalidateQueries({ queryKey: ["backend-auth-session"] });
    }
  }
}
