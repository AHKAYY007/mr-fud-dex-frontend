import { useEffect, useState } from "react";
import { checkHasGraduated } from "@/app/functions/checkHasGraduated";

export function useHasGraduated(curveAddress: `0x${string}` | undefined) {
  const [hasGraduated, setHasGraduated] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!curveAddress) {
      setHasGraduated(null);
      return;
    }

    const fetchStatus = async () => {
      try {
        const result = await checkHasGraduated(curveAddress);
        setHasGraduated(result);
        setError(null);
      } catch (err) {
        setError("Failed to fetch migration status");
        setHasGraduated(false);
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 10_000); // 10 seconds
    return () => clearInterval(interval);
  }, [curveAddress]);

  return {
    hasGraduated,
    isLoading: hasGraduated === null && error === null,
    error,
  };
}
