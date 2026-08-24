"use client";
import { motion } from "framer-motion";
import Image from "next/image";
import toast from "react-hot-toast";

interface Currency {
  name: "BNB" | "ETH";
  image: string;
  chain: "BSC" | "ETH";
}

interface Payload {
  chain: "BSC" | "ETH";
}

interface CurrencySelectorProps {
  bnbAmount: string;
  setBnbAmount: (val: string) => void;
  selectedCurrency: string;
  setSelectedCurrency: (val: "BNB" | "ETH") => void;
  currencies: Currency[];
  userBalance: string;
  setPayload: (payload: Payload) => void;
  dropdownOpen: boolean;
  setDropdownOpen: (val: boolean) => void;
}

export default function CurrencySelector({
  bnbAmount,
  setBnbAmount,
  selectedCurrency,
  setSelectedCurrency,
  currencies,
  userBalance,
  setPayload,
  dropdownOpen,
  setDropdownOpen,
}: CurrencySelectorProps) {
  return (
    <div className="relative w-full mb-4">
      <input
        type="number"
        min="0"
        step="0.0001"
        value={bnbAmount}
        onChange={(e) => {
          const value = parseFloat(e.target.value);
          const balance = parseFloat(userBalance);

          if (value > balance) {
            toast.error(
              `The maximum amount you can buy with is ${balance} BNB`,
            );
            return;
          }

          setBnbAmount(e.target.value);
        }}
        placeholder="0.00"
        className="w-full text-white placeholder:text-[#38B9FF] text-sm input-bg p-3 pr-24 rounded-md border input-border focus:outline-none"
      />

      {/* Button with selected currency inside input */}
      <div className="absolute inset-y-0 right-2 flex items-center">
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="text-white bg-[#005995] rounded-[7px] text-xs font-semibold px-4 py-2 flex items-center gap-1 focus:outline-none"
        >
          {selectedCurrency}
          {/* <svg
            className="w-4 h-4 ml-1"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19 9l-7 7-7-7"
            />
          </svg> */}
        </button>

        {/* Dropdown options */}
        {dropdownOpen && (
          <motion.ul
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.2 }}
            className="absolute bg-[#013253] gap-2 flex flex-col right-0 mt-1 p-2 rounded-[7px] shadow-lg"
          >
            {currencies.map((currency) => (
              <li
                key={currency.name}
                className="pr-6 pl-4 py-2 hover:bg-[#297eabc6] text-sm flex items-center cursor-pointer gap-2 bg-[#297DAB] rounded-full text-white"
                onClick={() => {
                  setSelectedCurrency(currency.name);
                  setPayload({ chain: currency.chain });
                  setDropdownOpen(false);
                }}
              >
                {currency.name}
                <Image alt="" src={currency.image} width={16} height={16} />
              </li>
            ))}
          </motion.ul>
        )}
      </div>
    </div>
  );
}
