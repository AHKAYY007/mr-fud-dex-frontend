"use client";
import { createContext, useContext, ReactNode } from "react";
import { useCachedBNBPrice } from "./useCachedBNBPrice";

interface BNBPriceContextType {
  price: number;
  loading: boolean;
  error: string | null;
  lastUpdated: number;
}

const BNBPriceContext = createContext<BNBPriceContextType | undefined>(
  undefined,
);

export const BNBPriceProvider = ({ children }: { children: ReactNode }) => {
  const bnbPriceData = useCachedBNBPrice();

  return (
    <BNBPriceContext.Provider value={bnbPriceData}>
      {children}
    </BNBPriceContext.Provider>
  );
};

export const useBNBPriceContext = () => {
  const context = useContext(BNBPriceContext);
  if (context === undefined) {
    throw new Error("useBNBPriceContext must be used within BNBPriceProvider");
  }
  return context;
};
