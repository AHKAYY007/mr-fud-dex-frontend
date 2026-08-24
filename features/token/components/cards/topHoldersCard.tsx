"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import { fetchOcicatHolders } from "@/lib/api/holders";
import { fetchTokenTrades } from "@/lib/api/trades";
import { CONSTANTS } from "@/web3/config/constants";
import { locked } from "@/web3/config/Locked";
import { useHoldersStore } from "@/store/holdersStore";
import { getWalletBalances } from "@/web3/utils/getWalletBalances";
import { formatNumber } from "@/lib/utils";
import toast from "react-hot-toast";
import { useTokenUpdate } from "@/context/TokenUpdateContext";
import { formatWalletAddress } from "@/lib/utils";

const OCICAT_CA = CONSTANTS.OCICAT_TOKEN_ADDRESS.toLowerCase();

type Props = {
  tokenCa: string;
  tokenCurve: string;
};

type Holder = {
  address: string;
  percent: number;
  value: string;
};

type Trade = {
  txHash: string;
  wallet: string;
};

type WalletBalance = {
  wallet: string;
  balance: number;
  percent: number;
};

type WalletBalanceCardProps = {
  wallet: string;
  tokenCurve: string;
  tokenCa: string;
  label?: string;
  index: number;
  balance: number;
  percent: number;
  loading: boolean;
};

function WalletBalanceCard({
  wallet,
  tokenCurve,
  tokenCa,
  label,
  index,
  balance,
  percent,
  loading,
}: WalletBalanceCardProps) {
  return (
    <div className="flex items-center gap-4 text-[#87DDFF] w-full">
      <div className="w-8 text-[#FFFFFF]">
        {String(index + 1).padStart(2, "0")}
      </div>
      <div className="flex font-mono w-full gap-2 items-center justify-start">
        <span className="relative h-5 w-5 flex items-center justify-center">
          <Image
            alt=""
            src={"/Blue cat 2 1.png"}
            layout="fill"
            objectFit="contain"
            objectPosition="center"
          />
        </span>
        {label ?? wallet.slice(0, 6) + "..." + wallet.slice(-4)}
      </div>
      {loading ? (
        <div className="flex justify-center items-center h-6 w-[70%]">
          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white" />
        </div>
      ) : (
        <div className="relative w-[70%] h-6 py-1 rounded-md overflow-hidden">
          <div
            className="absolute top-0 right-0 h-full bg-[#2F6786] rounded-md"
            style={{ width: `${percent + 0.5}rem` }}
          />
          <span className="absolute right-2 text-xs font-semibold">
            {formatNumber(percent)}%
          </span>
        </div>
      )}
    </div>
  );
}

function TopHoldersCard({ tokenCa, tokenCurve }: Props) {
  const isOcicat = tokenCa.toLowerCase() === OCICAT_CA;
  const [showMap, setShowMap] = useState(false);

  const {
    holders: storeHolders,
    loading: storeLoading,
    setHolders,
    setLoading,
  } = useHoldersStore();

  const { updateTopHolders } = useTokenUpdate();

  // Non-Ocicat state - use holders store instead of local state
  const [localLoading, setLocalLoading] = useState(false);
  const hasFetched = useRef(false);

  // For non-OCICAT tokens, the holders should come from the store
  // which gets updated by TokenUpdateContext after trades
  const holders = isOcicat ? storeHolders : storeHolders;
  const loading = isOcicat ? storeLoading : storeLoading;

  // Manual refresh function
  const refreshHolders = () => {
    if (tokenCurve) {
      updateTopHolders(tokenCa, tokenCurve);
    }
  };

  // Auto-refresh every 10 seconds
  useEffect(() => {
    if (tokenCurve && !isOcicat) {
      const interval = setInterval(() => {
        updateTopHolders(tokenCa, tokenCurve);
      }, 10000); // 10 seconds

      return () => clearInterval(interval);
    }
  }, [tokenCa, tokenCurve, isOcicat, updateTopHolders]);

  useEffect(() => {
    const loadHolders = async () => {
      if (hasFetched.current) return;
      hasFetched.current = true;

      if (isOcicat) {
        if (storeHolders.length > 0) return;
        setLoading(true);
        try {
          const raw = await fetchOcicatHolders();
          const filtered = raw.filter((holder) => {
            const wallet = holder.wallet?.toLowerCase();
            return wallet && !locked.has(wallet);
          });

          const formatted = filtered.map((h) => ({
            address: h.wallet.slice(0, 6) + "..." + h.wallet.slice(-4),
            percent: parseFloat(h.percentage) || 0,
            value: h.quantity ?? "—",
          }));

          // Sort Ocicat holders by percent desc
          formatted.sort((a, b) => b.percent - a.percent);

          setHolders(formatted);
        } catch (err) {
          console.error("Failed to load Ocicat holders:", err);
        } finally {
          setLoading(false);
        }
      } else {
        // For non-OCICAT tokens, load initial data if store is empty
        if (storeHolders.length > 0) return;

        try {
          setLocalLoading(true);
          setLoading(true);

          const trades: Trade[] = await fetchTokenTrades(tokenCa);
          const uniqueWallets: string[] = Array.from(
            new Set(
              trades
                .map((t: Trade) => t.wallet)
                .filter((w): w is string => typeof w === "string"),
            ),
          );

          // Ensure Curve Address is first and not duplicated
          const otherWallets = uniqueWallets.filter(
            (w) => w && w.toLowerCase() !== tokenCurve.toLowerCase(),
          );
          const walletsToCheck: string[] = [tokenCurve, ...otherWallets];

          // Fetch balances for all wallets in one go
          const results = await getWalletBalances(
            walletsToCheck,
            tokenCa as `0x${string}`,
          );

          const totalSupply = 1_000_000_000;
          const balances = results.map((r, i) => ({
            address: walletsToCheck[i],
            value: r.balance.toString(),
            percent: (r.balance / totalSupply) * 100,
          }));

          // Filter out zero balances except Curve
          const filtered = balances.filter(
            (b) =>
              parseFloat(b.value) > 0 ||
              b.address.toLowerCase() === tokenCurve.toLowerCase(),
          );

          // Sort: Curve first, then by percent descending
          const curveEntry = filtered.find(
            (b) => b.address.toLowerCase() === tokenCurve.toLowerCase(),
          );
          const others = filtered
            .filter((b) => b.address.toLowerCase() !== tokenCurve.toLowerCase())
            .sort((a, b) => b.percent - a.percent);

          const sorted = curveEntry ? [curveEntry, ...others] : others;

          setHolders(sorted);
        } catch (err) {
          console.error("Failed to load holders for token:", tokenCa, err);
        } finally {
          setLocalLoading(false);
          setLoading(false);
        }
      }
    };

    loadHolders();
  }, [
    tokenCurve,
    isOcicat,
    storeHolders.length,
    tokenCa,
    setHolders,
    setLoading,
  ]);

  return (
    <div className="box-bg max-h-[calc(100vh-10rem)] overflow-y-auto rounded-[18px] p-6 w-full text-white">
      <div className="flex items-center justify-between mb-6 gap-3">
        <h3 className="text-base sm:text-lg font-semibold">
          {showMap ? "Bubble Map View" : "Top Holders"}
        </h3>
        <div className="flex gap-2">
          <span
            className="text-[#00C3FE] font-medium text-xs bg-[#013253] rounded-[6px] text-[10px] p-1.5 sm:p-2.5 cursor-pointer hover:bg-[#014569] transition"
            onClick={() => setShowMap(!showMap)}
          >
            {showMap ? "Show Holders" : "Generate Bubble Map"}
          </span>
          <span
            className="text-white font-medium text-xs bg-[#1a5490] rounded-[6px] text-[10px] p-1.5 sm:p-2.5 cursor-pointer hover:bg-[#2a6490] transition"
            onClick={refreshHolders}
            title="Refresh holders data"
          >
            🔄
          </span>
        </div>
      </div>

      {showMap ? (
        <div className="relative w-full h-[calc(80vh-8rem)] rounded-xl overflow-hidden border border-[#38B9FF] shadow-lg">
          <div className="absolute inset-0 flex justify-center items-center z-10 pointer-events-none">
            <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
          </div>
          <iframe
            src={`https://app.bubblemaps.io/bsc/token/${tokenCa}`}
            width="100%"
            height="100%"
            frameBorder="0"
            allowFullScreen
            title="Bubble Map"
            className="absolute inset-0 z-20"
          />
        </div>
      ) : loading ? (
        <div className="flex justify-center items-center h-20">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
        </div>
      ) : holders.length === 0 ? (
        <p className="text-sm text-[#87DDFF]">No holder data available yet.</p>
      ) : (
        <div className="space-y-3 text-xs font-semibold w-full">
          {holders.map((holder, index) => (
            <div
              key={`${holder.address}-${index}`}
              className="flex items-center gap-4 text-[#87DDFF]"
            >
              <div className="w-8 text-[#FFFFFF]">
                {String(index + 1).padStart(2, "0")}
              </div>
              <div className="flex font-mono gap-2 items-center justify-start">
                <span className="relative h-5 w-5 flex items-center justify-center">
                  <Image
                    alt=""
                    src={"/Blue cat 2 1.png"}
                    layout="fill"
                    objectFit="contain"
                    objectPosition="center"
                  />
                </span>
                {holder.address.toLowerCase() === tokenCurve.toLowerCase()
                  ? "Curve"
                  : formatWalletAddress(holder.address)}
              </div>
              <div className="relative w-[70%] h-6 py-1 rounded-md overflow-hidden">
                <div
                  className="absolute top-0 right-0 h-full bg-[#2F6786] rounded-md"
                  style={{ width: `${holder.percent + 0.5}rem` }}
                />
                <span className="absolute right-2 text-xs font-semibold">
                  {formatNumber(holder.percent)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default TopHoldersCard;
