"use client";
import { useEffect, useRef, useState } from "react";
import useOnlineStatus from "../hooks/useOnlineStatus";
import { toast } from "react-hot-toast";

export default function NetworkStatusToast() {
  const isOnline = useOnlineStatus();
  const offlineToastId = useRef<string | null>(null);
  const [hasMounted, setHasMounted] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    if (!hasMounted) return;

    if (!isOnline) {
      setWasOffline(true);
      offlineToastId.current = toast.error("Offline – No internet connection", {
        id: "offline-toast",
        duration: Infinity,
        position: "bottom-right",
      });
    } else {
      if (offlineToastId.current) {
        toast.dismiss(offlineToastId.current);
        offlineToastId.current = null;
      }

      if (wasOffline) {
        toast.success("Back online", {
          duration: 3000,
          position: "bottom-right",
        });
        setWasOffline(false);
      }
    }
  }, [isOnline, hasMounted, wasOffline]);

  return null;
}
