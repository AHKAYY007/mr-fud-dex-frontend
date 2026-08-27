"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccount, useConnect } from "wagmi";
import { modal } from "@/context/AppKitProvider";
import {
  MetaMask,
  TrustWallet,
  BinanceWallet,
  CoinBase,
  WalletConnect,
} from "@/components/svgs";

export default function ConnectWalletPage() {
  const router = useRouter();
  const { isConnected } = useAccount();
  const { connectors, connectAsync, isPending } = useConnect();

  // If already connected, redirect back or to /swap
  useEffect(() => {
    if (isConnected) {
      if (window.history.length > 1) {
        router.back();
      } else {
        router.push("/swap");
      }
    }
  }, [isConnected, router]);

  const handleWalletSelect = async (walletId: string) => {
    try {
      if (walletId === "walletConnect") {
        modal.open({ view: "Connect" });
        return;
      }

      // Try finding the specific connector matching wallet name/id
      const connector = connectors.find(
        (c) =>
          c.name.toLowerCase().includes(walletId.toLowerCase()) ||
          c.id.toLowerCase().includes(walletId.toLowerCase()),
      );

      if (connector) {
        await connectAsync({ connector });
      } else {
        // Fall back to modal
        modal.open({ view: "Connect" });
      }
    } catch {
      modal.open({ view: "Connect" });
    }
  };

  const handleClose = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/swap");
    }
  };

  return (
    <div className="w-full flex justify-center bg-card-blue min-h-screen py-10 px-4 select-none">
      {/* Mobile container: 360px x 852px */}
      <div className="w-full max-w-[360px] flex flex-col items-center relative pt-[27px]">
        {/* Header (Connect Title + Subtitle + Close Circle Button) */}
        <div className="w-[315px] flex items-center justify-between">
          <div className="flex flex-col items-start gap-[6px]">
            <h1 className="text-xl font-bold text-white leading-6">Connect</h1>
            <p className="text-[15px] font-normal text-white leading-5">
              Choose a wallet to continue
            </p>
          </div>

          <button
            onClick={handleClose}
            className="w-[35px] h-[35px] flex items-center justify-center text-white hover:opacity-80 transition-opacity cursor-pointer"
            aria-label="Close"
          >
            <svg width="35" height="35" viewBox="0 0 35 35" fill="none">
              <path
                d="M17.5 32.0833C25.5542 32.0833 32.0833 25.5542 32.0833 17.5C32.0833 9.44584 25.5542 2.91667 17.5 2.91667C9.44584 2.91667 2.91667 9.44584 2.91667 17.5C2.91667 25.5542 9.44584 32.0833 17.5 32.0833ZM17.5 35C7.83502 35 0 27.165 0 17.5C0 7.83502 7.83502 0 17.5 0C27.165 0 35 7.83502 35 17.5C35 27.165 27.165 35 17.5 35ZM12.4414 10.3705L17.5 15.4287L22.5586 10.3705L24.6295 12.4414L19.5713 17.5L24.6295 22.5586L22.5586 24.6295L17.5 19.5713L12.4414 24.6295L10.3705 22.5586L15.4287 17.5L10.3705 12.4414L12.4414 10.3705Z"
                fill="white"
              />
            </svg>
          </button>
        </div>

        {/* Wallet Options List: 319px width, 16px gap */}
        <div className="w-[319px] flex flex-col gap-4 mt-[60px]">
          {/* 1. MetaMask */}
          <button
            onClick={() => handleWalletSelect("metamask")}
            disabled={isPending}
            className="w-full h-[66px] bg-wallet-card rounded-[16px] px-6 flex items-center justify-between hover:bg-wallet-card/80 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center gap-[22px]">
              <MetaMask width={32} height={32} />
              <span className="text-base font-medium text-wallet-text">
                MetaMask
              </span>
            </div>

            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              className="text-wallet-text"
            >
              <path
                d="M9 6L15 12L9 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* 2. Trust Wallet */}
          <button
            onClick={() => handleWalletSelect("trust")}
            disabled={isPending}
            className="w-full h-[66px] bg-wallet-card rounded-[16px] px-6 flex items-center justify-between hover:bg-wallet-card/80 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center gap-6">
              <TrustWallet width={32} height={32} />
              <span className="text-base font-medium text-wallet-text">
                Trust Wallet
              </span>
            </div>

            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              className="text-wallet-text"
            >
              <path
                d="M9 6L15 12L9 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* 3. Binance Wallet */}
          <button
            onClick={() => handleWalletSelect("binance")}
            disabled={isPending}
            className="w-full h-[66px] bg-wallet-card rounded-[16px] px-6 flex items-center justify-between hover:bg-wallet-card/80 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center gap-6">
              <BinanceWallet width={32} height={32} />
              <span className="text-base font-medium text-wallet-text">
                Binance Wallet
              </span>
            </div>

            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              className="text-wallet-text"
            >
              <path
                d="M9 6L15 12L9 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* 4. Coinbase Wallet */}
          <button
            onClick={() => handleWalletSelect("coinbase")}
            disabled={isPending}
            className="w-full h-[66px] bg-wallet-card rounded-[16px] px-6 flex items-center justify-between hover:bg-wallet-card/80 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center gap-6">
              <CoinBase width={32} height={32} />
              <span className="text-base font-medium text-wallet-text">
                CoinBase Wallet
              </span>
            </div>

            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              className="text-wallet-text"
            >
              <path
                d="M9 6L15 12L9 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* 5. WalletConnect */}
          <button
            onClick={() => handleWalletSelect("walletConnect")}
            disabled={isPending}
            className="w-full h-[66px] bg-wallet-card rounded-[16px] px-6 flex items-center justify-between hover:bg-wallet-card/80 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center gap-6">
              <WalletConnect width={32} height={32} />
              <span className="text-base font-medium text-wallet-text">
                WalletConnect
              </span>
            </div>

            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              className="text-wallet-text"
            >
              <path
                d="M9 6L15 12L9 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
