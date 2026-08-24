"use client";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { fetchAllTokens } from "@/lib/api";

export interface Token {
  _id: string;
  name: string;
  ticker: string;
  isBonding: boolean;
  description: string;
  bondingProgression: number;
  image: string;
  isAntiGeet: boolean;
  contractAddress: string;
  creatorWallet: string;
  launchType: string;
  telegram: string;
  twitter: string;
  website: string;
  totalSupply: number;
  initialPrice: number;
  volume24h: number;
  hardcap: number;
  curveAddress: string;
  currentPrice: number;
  buyCount24h: number;
  sellCount24h: number;
  createdAt: string;
  updatedAt: string;
  marketCap: number;
  percentageGraduated: number;
  __v: number;
}

interface TokensContextType {
  tokens: Token[];
  loading: boolean;
  refetchTokens: () => Promise<void>;
  currentPage: number;
  totalPages: number;
  totalTokens: number;
  setCurrentPage: (page: number) => void;
  loadMoreTokens: () => Promise<void>;
  hasMore: boolean;
}

const TokensContext = createContext<TokensContextType>({
  tokens: [],
  loading: true,
  refetchTokens: async () => {},
  currentPage: 1,
  totalPages: 1,
  totalTokens: 0,
  setCurrentPage: () => {},
  loadMoreTokens: async () => {},
  hasMore: false,
});

export const useTokens = () => useContext(TokensContext);

export const TokensProvider = ({ children }: { children: React.ReactNode }) => {
  const [allTokens, setAllTokens] = useState<Token[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTokens, setTotalTokens] = useState(0);
  const tokensPerPage = 20;

  // Get paginated tokens from all tokens
  const getPaginatedTokens = useCallback(
    (allTokensList: Token[], page: number) => {
      const startIndex = (page - 1) * tokensPerPage;
      const endIndex = startIndex + tokensPerPage;
      return allTokensList.slice(startIndex, endIndex);
    },
    [tokensPerPage],
  );

  const refetchTokens = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAllTokens();
      setAllTokens(data);
      setTotalTokens(data.length);
      setTotalPages(Math.ceil(data.length / tokensPerPage));
      setCurrentPage(1);
      setTokens(getPaginatedTokens(data, 1));
    } catch (err) {
      console.error("Token context fetch failed", err);
      setAllTokens([]);
      setTokens([]);
      setTotalTokens(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [getPaginatedTokens, tokensPerPage]);

  const setCurrentPageWithReset = useCallback(
    (page: number) => {
      if (page < 1 || page > totalPages || page === currentPage) return;
      setCurrentPage(page);
      setTokens(getPaginatedTokens(allTokens, page));
    },
    [currentPage, totalPages, allTokens, getPaginatedTokens],
  );

  useEffect(() => {
    refetchTokens();
  }, [refetchTokens]);

  return (
    <TokensContext.Provider
      value={{
        tokens,
        loading,
        refetchTokens,
        currentPage,
        totalPages,
        totalTokens,
        setCurrentPage: setCurrentPageWithReset,
        loadMoreTokens: async () => {}, // Not needed with client-side pagination
        hasMore: false, // Not needed with client-side pagination
      }}
    >
      {children}
    </TokensContext.Provider>
  );
};
