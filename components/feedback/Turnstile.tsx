"use client";
import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { env } from "@/lib/env";

interface TurnstileProps {
  onSuccess?: () => void;
  maxRetries?: number;
  retryDelay?: number; // in milliseconds
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        element: HTMLElement,
        options: {
          sitekey: string;
          theme?: string;
          callback?: () => void;
        },
      ) => void;
    };
  }
}

export default function Turnstile({
  onSuccess,
  maxRetries = 3,
  retryDelay = 2000,
}: TurnstileProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [verified, setVerified] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Observe visibility
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);
      },
      { threshold: 0.1 },
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      if (containerRef.current) {
        observer.unobserve(containerRef.current);
      }
    };
  }, []);

  // Render Turnstile with retry logic
  useEffect(() => {
    if (!visible || verified || !widgetRef.current) return;

    if (window.turnstile && !widgetRef.current.hasChildNodes()) {
      try {
        window.turnstile.render(widgetRef.current, {
          sitekey: env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "",
          theme: "light",
          callback: () => {
            setVerified(true);
            if (typeof onSuccess === "function") {
              onSuccess();
            }
          },
        });
      } catch (error) {
        console.error("Turnstile render error:", error);
      }
    } else if (attempt < maxRetries) {
      const timeout = setTimeout(() => {
        setAttempt((prev) => prev + 1);
      }, retryDelay);
      return () => clearTimeout(timeout);
    }
  }, [visible, verified, attempt, onSuccess, maxRetries, retryDelay]);

  // Unmount if not verified and not visible
  useEffect(() => {
    if (!visible && !verified && widgetRef.current) {
      widgetRef.current.innerHTML = "";
    }
  }, [visible, verified]);

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        async
        defer
        onLoad={() => setAttempt((prev) => prev + 1)}
      />
      <div ref={containerRef}>
        <div ref={widgetRef} className="cf-turnstile" />
      </div>
    </>
  );
}
