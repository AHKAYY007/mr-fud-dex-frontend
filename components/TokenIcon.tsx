"use client";

import React from "react";
import Image from "next/image";
import {
  BNB as BNBSvg,
  USDC as USDCSvg,
  ETH as ETHSvg,
  USDT as USDTSvg,
  DAI as DAISvg,
  XVS as XVSSvg,
} from "@/components/svgs";
import {
  resolveTokenSymbol,
  resolveTokenImage,
  NATIVE_BNB_LOWER,
  WBNB_LOWER,
  OCICAT_LOWER,
} from "@/lib/utils/tokenMeta";

interface TokenIconProps {
  symbol?: string;
  address?: string;
  image?: string;
  size?: number;
  className?: string;
}

export default function TokenIcon({
  symbol,
  address,
  image,
  size = 32,
  className = "",
}: TokenIconProps) {
  const resolvedSymbol = resolveTokenSymbol(symbol || address, "");
  const upperSymbol = resolvedSymbol.toUpperCase();
  const lowerAddress = address?.toLowerCase();
  const directImage = image || resolveTokenImage(lowerAddress || symbol);

  const style = { width: `${size}px`, height: `${size}px` };

  // Explicit image override (e.g. launchpad tokens or OCICAT)
  if (directImage) {
    return (
      <div
        style={style}
        className={`rounded-full overflow-hidden shrink-0 bg-white/5 border border-white/10 ${className}`}
      >
        <Image
          src={directImage}
          alt={upperSymbol || "Token"}
          width={size}
          height={size}
          className="w-full h-full object-cover rounded-full"
        />
      </div>
    );
  }

  // OCICAT by address or symbol
  if (
    lowerAddress === OCICAT_LOWER ||
    upperSymbol === "OCICAT" ||
    upperSymbol === "OCI"
  ) {
    return (
      <div
        style={style}
        className={`rounded-full overflow-hidden shrink-0 bg-white/5 border border-white/10 ${className}`}
      >
        <Image
          src="/ocicat.png"
          alt="OCICAT"
          width={size}
          height={size}
          className="w-full h-full object-cover rounded-full"
        />
      </div>
    );
  }

  // Native BNB or Wrapped BNB
  if (
    lowerAddress === NATIVE_BNB_LOWER ||
    lowerAddress === WBNB_LOWER ||
    upperSymbol === "BNB" ||
    upperSymbol === "WBNB"
  ) {
    return (
      <div
        style={style}
        className={`rounded-full overflow-hidden shrink-0 ${className}`}
      >
        <BNBSvg className="w-full h-full rounded-full" />
      </div>
    );
  }

  // USDT
  if (
    lowerAddress === "0x55d398326f99059ff775485246999027b3197955" ||
    upperSymbol === "USDT"
  ) {
    return (
      <div
        style={style}
        className={`rounded-full overflow-hidden shrink-0 ${className}`}
      >
        <USDTSvg className="w-full h-full rounded-full" />
      </div>
    );
  }

  // USDC
  if (
    lowerAddress === "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d" ||
    upperSymbol === "USDC"
  ) {
    return (
      <div
        style={style}
        className={`rounded-full overflow-hidden shrink-0 ${className}`}
      >
        <USDCSvg className="w-full h-full rounded-full" />
      </div>
    );
  }

  // ETH
  if (
    lowerAddress === "0x2170ed0880ac9a755fd29b2688956bd959f933f8" ||
    upperSymbol === "ETH"
  ) {
    return (
      <div
        style={style}
        className={`rounded-full overflow-hidden shrink-0 ${className}`}
      >
        <ETHSvg className="w-full h-full rounded-full" />
      </div>
    );
  }

  // DAI
  if (
    lowerAddress === "0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3" ||
    upperSymbol === "DAI"
  ) {
    return (
      <div
        style={style}
        className={`rounded-full overflow-hidden shrink-0 ${className}`}
      >
        <DAISvg className="w-full h-full rounded-full" />
      </div>
    );
  }

  // XVS
  if (
    lowerAddress === "0xcf6bb5389c92bdda8a3747ddb454cb7a64626c63" ||
    upperSymbol === "XVS"
  ) {
    return (
      <div
        style={style}
        className={`rounded-full overflow-hidden shrink-0 ${className}`}
      >
        <XVSSvg className="w-full h-full rounded-full" />
      </div>
    );
  }

  // Generic fallback with initials or short address
  const displayText =
    upperSymbol && upperSymbol !== "TOKEN"
      ? upperSymbol.slice(0, 3)
      : address && address.startsWith("0x")
        ? address.slice(2, 4).toUpperCase()
        : "TOK";

  return (
    <div
      style={style}
      className={`rounded-full bg-gradient-to-br from-[#00C3FE] to-[#0077D3] flex items-center justify-center text-white text-[9px] font-bold shrink-0 uppercase shadow-sm border border-white/10 ${className}`}
    >
      {displayText}
    </div>
  );
}
