"use client";

import { useCallback, useState } from "react";
import { useAccount, useSignMessage, useSwitchChain } from "wagmi";
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { getAddress, isAddress, isAddressEqual } from "viem";
import { bsc, bscTestnet } from "viem/chains";
import {
  limitSwapClient,
  limitSwapKy,
  type AuthSessionResponseDto,
} from "@/lib/api/mrfud/client";
import toast from "react-hot-toast";
import { formatErrorMessage } from "@/lib/utils/errorHandler";

export const isSupportedBackendChainId = (chainId?: number | null) => {
  return (
    typeof chainId === "number" &&
    (chainId === bsc.id || chainId === bscTestnet.id)
  );
};

export type SessionData = AuthSessionResponseDto;

export function useBackendAuth() {
  const { address, chainId, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { switchChainAsync } = useSwitchChain();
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
        const data: SessionData | null = await res.json();
        // The cookie can still hold the previous wallet's session after an
        // account switch. Treat it as signed out so the next limit order
        // authenticates the wallet that is actually connected.
        const sessionAddress = data?.address;
        if (
          !sessionAddress ||
          !isAddress(sessionAddress) ||
          !isAddressEqual(sessionAddress, address)
        ) {
          return null;
        }
        if (data.chainId && !isSupportedBackendChainId(data.chainId)) {
          return null;
        }
        return data;
      } catch {
        return null;
      }
    },
    enabled: Boolean(isConnected && address),
    staleTime: 1000 * 60 * 5,
  });

  const isAuthenticated = Boolean(session);

  const authenticate = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!isConnected || !address) {
        if (!options?.silent) {
          toast.error("Please connect your wallet first.");
        }
        return false;
      }

      let activeChainId = chainId;
      if (!isSupportedBackendChainId(activeChainId)) {
        if (switchChainAsync) {
          try {
            const switchedChain = await switchChainAsync({ chainId: bsc.id });
            activeChainId = switchedChain?.id ?? bsc.id;
          } catch {
            if (!options?.silent) {
              toast.error(
                "Please switch to BNB Chain to authenticate with the backend.",
              );
            }
            return false;
          }
        } else {
          if (!options?.silent) {
            toast.error("Unsupported network. Please switch to BNB Chain.");
          }
          return false;
        }
      }

      setIsAuthenticating(true);
      try {
        const challengeRes = await limitSwapClient.post({
          path: "/auth/challenge",
          json: {
            address: getAddress(address),
            chainId: activeChainId || bsc.id,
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
        if (!options?.silent) {
          const msg = formatErrorMessage(
            err,
            "Authentication failed. Please verify the request in your wallet and try again.",
          );
          toast.error(msg);
        }
        return false;
      } finally {
        setIsAuthenticating(false);
      }
    },
    [
      isConnected,
      address,
      chainId,
      switchChainAsync,
      signMessageAsync,
      queryClient,
    ],
  );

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
