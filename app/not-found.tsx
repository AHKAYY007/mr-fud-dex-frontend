"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NotFound() {
  const router = useRouter();
  const [countdown, setCountdown] = useState(10);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    const timeout = setTimeout(() => {
      router.push("/");
    }, 10000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center m-auto text-center p-4">
      <h1 className="font-bold text-3xl">404 – Not Found</h1>
      <p className="font-medium text-lg">We couldn’t find that page.</p>
      <p className="text-sm text-[#f2f2f29a] opacity-90 mb-2">
        Redirecting to homepage in{" "}
        <span className="font-semibold">{countdown}</span> seconds...
      </p>
      <Link
        href="/"
        className="rounded-full mx-auto my-2 bg-white py-2.5 px-3.5 font-semibold relative text-[#0077D3]"
      >
        Return to homepage
      </Link>
    </div>
  );
}
