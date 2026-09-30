"use client";

import { useEffect, useRef, useCallback } from "react";
import { useAccount, useChainId, useSwitchChain, useBalance } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { bsc } from "viem/chains";
import toast from "react-hot-toast";
import { formatWalletAddress } from "@/lib/utils";

export const TARGET_CHAIN_ID = bsc.id; // 56 (BSC Mainnet)

export interface NetworkManagerResult {
  isCorrectNetwork: boolean;
  targetChainId: number;
  currentChainId: number | undefined;
  isSwitching: boolean;
  switchToBsc: () => Promise<void>;
}

const WALLET_TOAST_ID = "wallet-connection-toast";

/**
 * useNetworkManager:
 * - Auto-detects wrong networks and prompts auto-switch
 * - Handles wallet connection & balance loading toast feedback
 * - Handles account switching (invalidating balances, quotes, and state)
 * - Handles wallet disconnection cleanup
 * - Prevents infinite toast/switch loops when user rejects switch
 */
export function useNetworkManager() {
  const { address, isConnected, isConnecting, isReconnecting } = useAccount();
  const currentChainId = useChainId();
  const queryClient = useQueryClient();
  const { switchChain, isPending: isSwitching } = useSwitchChain();

  const {
    data: balanceData,
    isLoading: isBalanceLoading,
    isFetching: isBalanceFetching,
    isError: isBalanceError,
  } = useBalance({
    address,
    chainId: currentChainId || TARGET_CHAIN_ID,
    query: {
      enabled: Boolean(address && isConnected),
    },
  });

  const prevAddressRef = useRef<string | undefined>(address);
  const prevChainIdRef = useRef<number | undefined>(currentChainId);
  const userRejectedSwitchRef = useRef<boolean>(false);
  const wasConnectedRef = useRef<boolean>(Boolean(isConnected && address));
  const isConnectingSessionRef = useRef<boolean>(false);
  const initialMountRef = useRef<boolean>(true);

  const isCorrectNetwork = !isConnected || currentChainId === TARGET_CHAIN_ID;

  // Manual trigger for UI buttons (e.g. "Switch to BNB Chain")
  const switchToBsc = useCallback(async () => {
    if (!switchChain) return;
    userRejectedSwitchRef.current = false;
    try {
      await switchChain({ chainId: TARGET_CHAIN_ID });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      if (
        errorMsg.toLowerCase().includes("user rejected") ||
        errorMsg.toLowerCase().includes("rejected")
      ) {
        userRejectedSwitchRef.current = true;
        toast.error("Network switch was rejected in wallet.");
      } else {
        toast.error("Failed to switch network to BNB Chain.");
      }
    }
  }, [switchChain]);

  // 1. Network Auto-Switch on connect or chain change
  useEffect(() => {
    if (!isConnected || !switchChain) return;

    if (currentChainId !== TARGET_CHAIN_ID) {
      // If user recently rejected, don't spam prompt unless chain changed again
      if (
        userRejectedSwitchRef.current &&
        prevChainIdRef.current === currentChainId
      ) {
        return;
      }

      const timeoutId = setTimeout(() => {
        switchChain(
          { chainId: TARGET_CHAIN_ID },
          {
            onError: (error) => {
              if (
                error.message.toLowerCase().includes("user rejected") ||
                error.message.toLowerCase().includes("rejected")
              ) {
                userRejectedSwitchRef.current = true;
                toast.error("Please switch to BNB Smart Chain to trade.", {
                  id: "switch-chain-reject-toast",
                });
              } else {
                toast.error("Failed to switch network to BNB Chain.", {
                  id: "switch-chain-error-toast",
                });
              }
            },
            onSuccess: () => {
              userRejectedSwitchRef.current = false;
              toast.success("Switched to BNB Smart Chain", {
                id: "switch-chain-success-toast",
              });
              queryClient.invalidateQueries();
            },
          },
        );
      }, 300);

      return () => clearTimeout(timeoutId);
    } else {
      userRejectedSwitchRef.current = false;
    }

    prevChainIdRef.current = currentChainId;
  }, [isConnected, currentChainId, switchChain, queryClient]);

  // 2. Wallet Connection & Balance Loading Feedback
  useEffect(() => {
    // Skip initial mount if already connected to avoid noisy toasts on refresh
    if (initialMountRef.current) {
      initialMountRef.current = false;
      wasConnectedRef.current = Boolean(isConnected && address);
      return;
    }

    // Step A: Wallet is actively connecting or reconnecting
    if (isConnecting || isReconnecting) {
      isConnectingSessionRef.current = true;
      toast.loading("Connecting wallet & loading data...", {
        id: WALLET_TOAST_ID,
      });
      return;
    }

    // If connection was cancelled/failed without connecting
    if (!isConnected && !isConnecting && isConnectingSessionRef.current) {
      isConnectingSessionRef.current = false;
      toast.dismiss(WALLET_TOAST_ID);
      return;
    }

    // Step B: User just transitioned to connected
    if (isConnected && address && !wasConnectedRef.current) {
      wasConnectedRef.current = true;
      isConnectingSessionRef.current = true;

      if (isBalanceLoading || isBalanceFetching || !balanceData) {
        toast.loading(
          `Connected ${formatWalletAddress(address) ?? ""}! Loading wallet balance...`,
          { id: WALLET_TOAST_ID },
        );
      }
    }

    // Step C: Wallet is connected and balance data has loaded
    if (isConnectingSessionRef.current && isConnected && address) {
      if (
        !isBalanceLoading &&
        !isBalanceFetching &&
        (balanceData || isBalanceError)
      ) {
        isConnectingSessionRef.current = false;
        const formattedBalance = balanceData?.formatted
          ? `${parseFloat(balanceData.formatted).toFixed(4)} ${balanceData.symbol}`
          : "";

        const message = formattedBalance
          ? `Wallet connected! Balance: ${formattedBalance}`
          : `Wallet connected: ${formatWalletAddress(address)}`;

        toast.success(message, {
          id: WALLET_TOAST_ID,
          duration: 4000,
        });
      }
    }
  }, [
    isConnected,
    isConnecting,
    isReconnecting,
    address,
    balanceData,
    isBalanceLoading,
    isBalanceFetching,
    isBalanceError,
  ]);

  // 3. Account Switching & Disconnection Handling
  useEffect(() => {
    const prevAddress = prevAddressRef.current;

    // A. Account Switched
    if (
      prevAddress &&
      address &&
      prevAddress.toLowerCase() !== address.toLowerCase()
    ) {
      toast.success(
        `Account switched to ${address.slice(0, 6)}...${address.slice(-4)}`,
        { id: "account-switched-toast" },
      );
      // Invalidate all wagmi & app queries to purge stale balances/allowances
      queryClient.invalidateQueries();
    }

    // B. Account Disconnected
    if (prevAddress && !address && !isConnected) {
      wasConnectedRef.current = false;
      isConnectingSessionRef.current = false;
      toast.dismiss(WALLET_TOAST_ID);
      toast("Wallet disconnected", {
        icon: "🔌",
        id: "wallet-disconnect-toast",
      });
      // Purge query cache to reset balances and private states
      queryClient.clear();
    }

    prevAddressRef.current = address;
  }, [address, isConnected, queryClient]);

  return {
    isCorrectNetwork,
    targetChainId: TARGET_CHAIN_ID,
    currentChainId,
    isSwitching,
    switchToBsc,
  };
}
