"use client";
import { useEffect, useState, useRef } from "react";


export default function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);
  const hasMounted = useRef(false);

  useEffect(() => {
    const updateOnlineStatus = () => {
      if (hasMounted.current) {
        setIsOnline(navigator.onLine);
      }
    };

    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);

    // Mark as mounted after first render
    hasMounted.current = true;

    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, []);

  return isOnline;
}
