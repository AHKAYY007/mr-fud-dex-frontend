"use client";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";

export function useLivePrice(tokenAddress: string) {
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    const socket = io("https://fudclub-test.up.railway.app", {
      path: "/events", 
      transports: ["websocket"],
    });

    socket.emit("subscribe:token", { tokenAddress });

    socket.on("chart:update", (data) => {
      if (data?.price) {
        setPrice(data.price);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [tokenAddress]);

  return price;
}
