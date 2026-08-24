"use client";

import type { MouseEvent, ReactNode, AnchorHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import NProgress from "nprogress";
import "nprogress/nprogress.css";

NProgress.configure({ showSpinner: false });

interface SmartLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
}

export default function SmartLink({
  href,
  children,
  ...props
}: SmartLinkProps) {
  const router = useRouter();

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    NProgress.start();
    router.push(href);
  };

  return (
    <a
      href={href}
      // onClick={handleClick}
      {...props}
    >
      {children}
    </a>
  );
}
