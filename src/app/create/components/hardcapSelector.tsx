"use client";

interface HardcapSelectorProps {
  selectedCurrency: string;
  selectedHardCap: number;
  setSelectedHardCap: (val: number) => void;
  currencies: { name: string; hardCap: number[] }[];
}

export default function HardcapSelector({
  selectedCurrency,
  selectedHardCap,
  setSelectedHardCap,
  currencies,
}: HardcapSelectorProps) {
  const hardCaps =
    currencies.find((c) => c.name === selectedCurrency)?.hardCap || [];

  return (
    <div className="flex gap-2 mb-4">
      {hardCaps.map((val, index, arr) => {
        const isDisabled = index >= arr.length - 1;
        const isSelected = selectedHardCap === val;

        return (
          <button
            key={val}
            onClick={() => !isDisabled && setSelectedHardCap(val)}
            disabled={isDisabled}
            className={`px-2 py-2 rounded-full text-xs ${
              isDisabled
                ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                : isSelected
                ? "bg-white text-black"
                : "bg-[#52525280] hover:bg-white text-white hover:text-black"
            }`}
          >
            {val} {selectedCurrency}
          </button>
        );
      })}
    </div>
  );
}
