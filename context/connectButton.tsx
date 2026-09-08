"use client";

import { useConnectWallet } from "@web3-onboard/react";
import { useAccount } from "wagmi";
import { formatWalletAddress } from "@/lib/utils";

export default function ConnectButton() {
  const [{ wallet, connecting }, connect, disconnect] = useConnectWallet();
  const { address, isConnected } = useAccount();

  const userAddress = wallet?.accounts[0]?.address || address;
  const connected = !!userAddress && (isConnected || !!wallet);

  if (connected) {
    return (
      <button
        onClick={() => wallet && disconnect(wallet)}
        className="relative px-4 py-2 text-white rounded-full bg-[#154A7E] hover:bg-[#1a5b9b] transition-colors text-sm font-medium"
      >
        {formatWalletAddress(userAddress)}
      </button>
    );
  }

  return (
    <button
      disabled={connecting}
      onClick={() => connect()}
      className="relative px-5 py-2 text-white rounded-full bg-[#00c3fe] hover:bg-[#00b0e6] transition-colors text-sm font-semibold disabled:opacity-50"
    >
      {connecting ? "Connecting..." : "Connect Wallet"}
    </button>
  );
}
