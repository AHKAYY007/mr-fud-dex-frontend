"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import NProgress from "nprogress";
import "nprogress/nprogress.css";

NProgress.configure({ showSpinner: false });

export default function SmartRouteLoader() {
  const pathname = usePathname();

  useEffect(() => {
    NProgress.done(); // Stop loader when route has rendered
  }, [pathname]);

  return null;
}
