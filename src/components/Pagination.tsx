"use client";
import { motion } from "framer-motion";
import Image from "next/image";
import { useRipple } from "@/hooks/useRipple";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalTokens: number;
  onPageChange: (page: number) => void;
  loading?: boolean;
  tokensPerPage?: number;
  sectionId?: string; // For scrolling to the section
}

export default function Pagination({
  currentPage,
  totalPages,
  totalTokens,
  onPageChange,
  loading = false,
  tokensPerPage = 12,
  sectionId,
}: PaginationProps) {
  const ripple = useRipple();

  const handlePageClick = (page: number) => {
    if (page !== currentPage && !loading) {
      onPageChange(page);
      
      // Scroll to the section after page change
      if (sectionId) {
        const element = document.getElementById(sectionId);
        if (element) {
          element.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'start' 
          });
        }
      }
    }
  };

  const getVisiblePages = () => {
    const maxVisible = 5;
    const start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    const end = Math.min(totalPages, start + maxVisible - 1);
    
    const pages = [];
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    return pages;
  };

  if (totalPages <= 1) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full flex flex-col items-center gap-4 py-8"
    >
      {/* Results info */}
      {/* <div className="text-sm text-[#87DDFF] font-medium">
        Showing {((currentPage - 1) * tokensPerPage) + 1} - {Math.min(currentPage * tokensPerPage, totalTokens)} of {totalTokens} tokens
      </div> */}

      {/* Pagination controls */}
      <div className="flex items-center gap-2 bg-[#02021399] border border-[#38B9FF] rounded-full px-4 py-2">
        {/* Previous button */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => handlePageClick(currentPage - 1)}
          disabled={currentPage === 1 || loading}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            currentPage === 1 || loading
              ? "text-gray-500 cursor-not-allowed"
              : "text-white hover:bg-white hover:text-black"
          }`}
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </motion.button>

        {/* Page numbers */}
        <div className="flex items-center gap-1">
          {getVisiblePages().map((page, index) => (
            <motion.button
              key={page}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handlePageClick(page)}
              disabled={loading}
              className={`w-8 h-8 rounded-full text-xs font-medium transition-all ${
                page === currentPage
                  ? "bg-white text-black"
                  : "text-white hover:bg-white hover:text-black"
              } ${loading ? "cursor-not-allowed" : ""}`}
            >
              {page}
            </motion.button>
          ))}

          {/* Ellipsis for truncated pages */}
          {totalPages > 5 && (
            <>
              {currentPage < totalPages - 2 && (
                <span className="text-[#87DDFF] px-2">...</span>
              )}
              {currentPage < totalPages - 1 && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handlePageClick(totalPages)}
                  disabled={loading}
                  className={`w-8 h-8 rounded-full text-xs font-medium transition-all ${
                    totalPages === currentPage
                      ? "bg-white text-black"
                      : "text-white hover:bg-white hover:text-black"
                  } ${loading ? "cursor-not-allowed" : ""}`}
                >
                  {totalPages}
                </motion.button>
              )}
            </>
          )}
        </div>

        {/* Next button */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => handlePageClick(currentPage + 1)}
          disabled={currentPage === totalPages || loading}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            currentPage === totalPages || loading
              ? "text-gray-500 cursor-not-allowed"
              : "text-white hover:bg-white hover:text-black"
          }`}
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </motion.button>
      </div>

      {/* Loading indicator */}
      {loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center gap-2 text-[#87DDFF] text-sm"
        >
          <div className="w-4 h-4 border-2 border-[#87DDFF] border-t-transparent rounded-full animate-spin" />
          Loading...
        </motion.div>
      )}
    </motion.div>
  );
}
