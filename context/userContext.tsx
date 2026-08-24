"use client";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { UserProfile } from "../types";
import { fetchUser } from "@/lib/api";
import { useAccount } from "wagmi";

interface UserContextType {
  user: UserProfile | null;
  loading: boolean;
  refreshUser: () => void;
}

const UserContext = createContext<UserContextType>({
  user: null,
  loading: true,
  refreshUser: () => {},
});

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const { address } = useAccount();

  const getUser = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    try {
      const res = await fetchUser(address);
      const data: UserProfile = res;

      // Only update if data actually changed
      setUser((prev) => {
        const nextUser: UserProfile = {
          ...data,
          tradingStats: {
            ...data.tradingStats,
            totalVolume: parseFloat(
              (data.tradingStats?.totalVolume || 0).toFixed(2),
            ),
            buyVolume: parseFloat(
              (data.tradingStats?.buyVolume || 0).toFixed(2),
            ),
            sellVolume: parseFloat(
              (data.tradingStats?.sellVolume || 0).toFixed(2),
            ),
          },
          totalRewards: data.totalRewards,
          referralRewards: data.referralRewards,
          tradingRewards: data.tradingRewards,
        };

        // Prevent unnecessary re-renders
        if (JSON.stringify(prev) === JSON.stringify(nextUser)) {
          return prev;
        }
        return nextUser;
      });
    } catch (error) {
      console.error("Error fetching user profile:", error);
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    if (address) {
      getUser();
    }
  }, [address, getUser]);

  return (
    <UserContext.Provider value={{ user, loading, refreshUser: getUser }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);
