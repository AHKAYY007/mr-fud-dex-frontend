"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { Campaign } from "@/types";
import { fetchAllCampaigns } from "../lib/api";

interface CampaignContextType {
  campaigns: Campaign[];
  loading: boolean;
  refetchCampaigns: () => Promise<void>;
  currentPage: number;
  totalPages: number;
  totalCampaigns: number;
  setCurrentPage: (page: number) => void;
  loadMoreCampaigns: () => Promise<void>;
  hasMore: boolean;
}

const CampaignContext = createContext<CampaignContextType>({
  campaigns: [],
  loading: true,
  refetchCampaigns: async () => {},
  currentPage: 1,
  totalPages: 1,
  totalCampaigns: 0,
  setCurrentPage: () => {},
  loadMoreCampaigns: async () => {},
  hasMore: false,
});

export const CampaignProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [allCampaigns, setAllCampaigns] = useState<Campaign[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCampaigns, setTotalCampaigns] = useState(0);
  const campaignsPerPage = 20;

  // Get paginated campaigns from all campaigns
  const getPaginatedCampaigns = useCallback(
    (allCampaignsList: Campaign[], page: number) => {
      const startIndex = (page - 1) * campaignsPerPage;
      const endIndex = startIndex + campaignsPerPage;
      return allCampaignsList.slice(startIndex, endIndex);
    },
    [campaignsPerPage],
  );

  const refetchCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAllCampaigns();
      setAllCampaigns(data);
      setTotalCampaigns(data.length);
      setTotalPages(Math.ceil(data.length / campaignsPerPage));
      setCurrentPage(1);
      setCampaigns(getPaginatedCampaigns(data, 1));
    } catch (err) {
      console.error("Campaign context fetch failed", err);
      setAllCampaigns([]);
      setCampaigns([]);
      setTotalCampaigns(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [getPaginatedCampaigns, campaignsPerPage]);

  const setCurrentPageWithReset = useCallback(
    (page: number) => {
      if (page < 1 || page > totalPages || page === currentPage) return;
      setCurrentPage(page);
      setCampaigns(getPaginatedCampaigns(allCampaigns, page));
    },
    [currentPage, totalPages, allCampaigns, getPaginatedCampaigns],
  );

  useEffect(() => {
    refetchCampaigns();
  }, [refetchCampaigns]);

  return (
    <CampaignContext.Provider
      value={{
        campaigns,
        loading,
        refetchCampaigns,
        currentPage,
        totalPages,
        totalCampaigns,
        setCurrentPage: setCurrentPageWithReset,
        loadMoreCampaigns: async () => {}, // Not needed with client-side pagination
        hasMore: false, // Not needed with client-side pagination
      }}
    >
      {children}
    </CampaignContext.Provider>
  );
};

export const useCampaigns = () => useContext(CampaignContext);
