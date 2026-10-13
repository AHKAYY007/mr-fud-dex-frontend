"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAccount, useDisconnect } from "wagmi";
import { modal, disconnectAllWallets } from "@/context/AppKitProvider";
import { onboard } from "@/context/onboard.config";
import { formatWalletAddress } from "@/lib/utils";
import { useRipple } from "@/hooks/useRipple";
import toast from "react-hot-toast";
import { Copy, RefreshCw, LogOut, ChevronDown } from "lucide-react";

export default function CustomConnectButton() {
  const { address, isConnected, isConnecting } = useAccount();
  const { disconnectAsync } = useDisconnect();
  const ripple = useRipple();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [onboardAddress, setOnboardAddress] = useState<string | null>(null);

  useEffect(() => {
    const wallets$ = onboard.state.select("wallets");
    const sub = wallets$.subscribe((wallets) => {
      const active = wallets[0]?.accounts[0]?.address;
      setOnboardAddress(active || null);
    });
    return () => sub.unsubscribe();
  }, []);

  const activeAddress = address || onboardAddress;
  const isWalletConnected = isConnected || Boolean(onboardAddress);

  const pathname = usePathname();
  const show = pathname !== "/";
  const shortenedAddress =
    activeAddress && isWalletConnected
      ? formatWalletAddress(activeAddress)
      : isConnecting
        ? "Connecting..."
        : "Connect";

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen]);

  const handleButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    ripple(e);
    if (!isWalletConnected) {
      modal.open();
    } else {
      setMenuOpen((prev) => !prev);
    }
  };

  const handleCopyAddress = async () => {
    if (activeAddress) {
      await navigator.clipboard.writeText(activeAddress);
      toast.success("Address copied to clipboard!");
      setMenuOpen(false);
    }
  };

  const handleSwitchWallet = async () => {
    setMenuOpen(false);
    try {
      await disconnectAllWallets();
      await disconnectAsync();
    } catch (e) {
      console.warn("Disconnect prior to switch:", e);
    }
    setTimeout(() => {
      modal.open();
    }, 150);
  };

  const handleDisconnect = async () => {
    setMenuOpen(false);
    try {
      await disconnectAllWallets();
      await disconnectAsync();
      toast.success("Wallet disconnected", { id: "disconnect-success" });
    } catch (e) {
      console.error("Disconnect error:", e);
    }
  };

  if (!show) return null;

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <button
        onClick={handleButtonClick}
        disabled={isConnecting}
        className={`relative px-4 py-2 text-white rounded-full flex items-center gap-2 overflow-hidden group cursor-pointer text-sm font-medium transition-all duration-200 shadow-md ${
          isWalletConnected
            ? "bg-[#0a2744] hover:bg-[#0e355c] border border-[#154A7E]"
            : "bg-[#00c3feca] hover:bg-[#00b0e6]"
        } ${isConnecting ? "opacity-80 cursor-wait" : ""}`}
      >
        {isConnecting && (
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
        )}
        <span>{shortenedAddress}</span>
        {isWalletConnected && (
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              menuOpen ? "rotate-180" : ""
            }`}
          />
        )}
        <span className="absolute inset-0 before:absolute before:right-full before:top-0 before:h-full before:w-full before:bg-[#b0b6c026] before:transition-all before:duration-300 group-hover:before:right-0 before:z-[-1] rounded cursor-pointer" />
      </button>

      {/* Connected Options Dropdown */}
      {isWalletConnected && menuOpen && (
        <div className="absolute right-0 max-sm:-right-4 mt-2 w-52 rounded-xl bg-[#061325] border border-[#154A7E] shadow-2xl py-2 z-[999] text-white animate-in fade-in zoom-in-95 duration-100 backdrop-blur-md">
          <div className="px-3 py-2 border-b border-[#154A7E]/60 mb-1">
            <p className="text-xs text-gray-400">Connected Wallet</p>
            <p className="text-sm font-semibold truncate text-[#00C3FE]">
              {activeAddress}
            </p>
          </div>

          <button
            onClick={handleCopyAddress}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-200 hover:bg-[#0a2744] hover:text-[#00C3FE] transition-colors text-left"
          >
            <Copy className="w-4 h-4 text-gray-400" />
            <span>Copy Address</span>
          </button>

          <button
            onClick={handleSwitchWallet}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-200 hover:bg-[#0a2744] hover:text-[#00C3FE] transition-colors text-left"
          >
            <RefreshCw className="w-4 h-4 text-gray-400" />
            <span>Switch Wallet</span>
          </button>

          <div className="border-t border-[#154A7E]/60 my-1" />

          <button
            onClick={handleDisconnect}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-400 hover:bg-red-950/40 hover:text-red-300 transition-colors text-left"
          >
            <LogOut className="w-4 h-4 text-red-400" />
            <span>Disconnect</span>
          </button>
        </div>
      )}
    </div>
  );
}
