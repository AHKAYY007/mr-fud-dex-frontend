"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function useDefaultSlippage() {
  const pathname = usePathname();
  const [selectedSlippage, setSelectedSlippage] = useState<string>("7%");

  useEffect(() => {
    if (pathname === "/token") {
      setSelectedSlippage("7%");
    } else if (pathname.startsWith("/token/")) {
      setSelectedSlippage("1%");
    }
  }, [pathname]);

  return [selectedSlippage, setSelectedSlippage] as const;
}
