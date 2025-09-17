"use client";
import { useRef } from "react";
import { motion } from "framer-motion";
import Image from "next/image";

type SearchBarProps = {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  onSearch?: () => void;
  className?: string;
};

function SearchBar({
  searchTerm,
  setSearchTerm,
  onSearch,
  className = "rounded-full",
}: SearchBarProps) {
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div className="relative w-full max-w-2xl mx-auto">
      <motion.div
        ref={ref}
        className={`flex items-center border border-[#DBD9FF] ${className} bg-gradient-to-r from-[#554eb994] to-[#2623537f] text-white h-14 overflow-hidden shadow-lg backdrop-blur-md px-4`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        {/* Left Icon */}
        <Image
          src="/search.png"
          alt="Search icon"
          width={24}
          height={24}
          className="mr-3"
        />

        {/* Input Field */}
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-transparent outline-none placeholder-gray-300 placeholder:text-xs  w-full text-base"
          placeholder="Search"
        />

        {/* Search Button */}
        <button
          onClick={onSearch}
          className="ml-3 px-4 py-2 bg-[#00C3FE] text-white rounded-full drop-shadow-[0_4px_4px_#7BE9FFD1] hover:bg-[#009AD6] transition-class text-sm"
        >
          Search
        </button>
      </motion.div>
    </div>
  );
}

export default SearchBar;
