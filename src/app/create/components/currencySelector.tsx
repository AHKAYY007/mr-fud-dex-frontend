"use client";
import { motion } from "framer-motion";
import Image from "next/image";
import toast from "react-hot-toast";

interface Currency {
  name: string;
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
          const value = e.target.value;
          const numericValue = parseFloat(value);

          if (isNaN(numericValue)) {
            setBnbAmount("");
            return;
          }

          if (numericValue > Number(userBalance)) {
            toast.error(
              `Insufficient balance. You have ${userBalance} ${selectedCurrency} remaining.`
            );
            return;
          }

          setBnbAmount(value);
        }}
        onWheel={(e) => e.currentTarget.blur()}
        placeholder="1.0000"
        className="w-full bg-[#013253] input-border text-white px-4 py-3 pr-[90px] rounded-[6px] border-[1px] placeholder-[#87DDFF]"
      />

      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-10">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="bg-[#297DAB] text-white px-3 py-1 rounded-[7px] text-sm flex items-center gap-1"
        >
          <Image
            alt={selectedCurrency}
            src={
              currencies.find(
                (c) => c.name.toLowerCase() === selectedCurrency.toLowerCase()
              )?.image || currencies[0].image
            }
            width={16}
            height={16}
          />

          {selectedCurrency}
          <span
            className={`transition-transform ${
              dropdownOpen ? "rotate-180" : "rotate-0"
            }`}
          >
            <Image alt="" src="/arrow-down.png" width={16} height={16} />
          </span>
        </button>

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
                  setSelectedCurrency(currency.name as "BNB" | "ETH");
                  setPayload({ chain: currency.chain as "BSC" | "ETH" });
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
