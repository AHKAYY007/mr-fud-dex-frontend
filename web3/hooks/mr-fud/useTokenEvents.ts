"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useEffect } from "react";
import { useWatchContractEvent } from "wagmi";
import { useTokenUpdate } from "@/context/TokenUpdateContext";
import abi from "@/web3/ABIs/bonding-curve.json";

export const useTokenEvents = (
  tokenAddress: string,
  curveAddress: string,
  currentPrice: number,
  onUpdate?: () => void,
) => {
  const { triggerTokenUpdate } = useTokenUpdate();

  const handleUpdate = () => {
    triggerTokenUpdate(tokenAddress, curveAddress, currentPrice);
    if (onUpdate) onUpdate();
  };

  // Watch for Bought events
  useWatchContractEvent({
    address: curveAddress as `0x${string}`,
    abi,
    eventName: "Bought",
    onLogs(logs) {
      console.log("🔥 Bought event detected on-chain!", logs);
      handleUpdate();
    },
  });

  // Watch for Sold events
  useWatchContractEvent({
    address: curveAddress as `0x${string}`,
    abi,
    eventName: "Sold",
    onLogs(logs) {
      console.log("💧 Sold event detected on-chain!", logs);
      handleUpdate();
    },
  });

  // Watch for Migration events
  useWatchContractEvent({
    address: curveAddress as `0x${string}`,
    abi,
    eventName: "MigrationTriggered",
    onLogs(logs) {
      console.log("🎓 MigrationTriggered event detected on-chain!", logs);
      handleUpdate();
    },
  });

  // Watch for LPMigrated events
  useWatchContractEvent({
    address: curveAddress as `0x${string}`,
    abi,
    eventName: "LPMigrated",
    onLogs(logs) {
      console.log("🚀 LPMigrated event detected on-chain!", logs);
      handleUpdate();
    },
  });
};
