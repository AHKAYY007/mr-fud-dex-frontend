import React from "react";
import RatingStars from "./rating-stars";
import { formatChangePercent } from "@/lib/utils";

type TokenPriceProps = {
  tokenAddress: string;
  tokenPrice?: number;
  changePerDay?: number;
  rating?: number;
};

const TokenPrice: React.FC<TokenPriceProps> = ({
  tokenPrice,
  changePerDay,
  rating,
}) => {
  const formatPrice = (price?: number): string => {
    // Handle invalid, missing, zero, or non-finite values
    if (
      price === undefined ||
      price === null ||
      isNaN(price) ||
      !isFinite(price) || // <-- prevents Infinity / -Infinity
      price === 0
    ) {
      return "$--"; // or "" if you prefer nothing at all
    }

    const isNegative = price < 0;
    const abs = Math.abs(price);

    // Thresholds for suffixes
    const QUINTILLION = 1e18;
    const QUADRILLION = 1e15;
    const TRILLION = 1e12;
    const BILLION = 1e9;
    const MILLION = 1e6;
    const THOUSAND = 1e3;

    // Large numbers: use suffixes
    if (abs >= QUINTILLION) {
      const val = abs / QUINTILLION;
      return `${isNegative ? "-" : ""}$--Q`;
    }
    if (abs >= QUADRILLION) {
      const val = abs / QUADRILLION;
      return `${isNegative ? "-" : ""}$--Q`;
    }
    if (abs >= TRILLION) {
      const val = abs / TRILLION;
      return `${isNegative ? "-" : ""}$${val.toFixed(2)}T`;
    }
    if (abs >= BILLION) {
      const val = abs / BILLION;
      return `${isNegative ? "-" : ""}$${val.toFixed(2)}B`;
    }
    if (abs >= MILLION) {
      const val = abs / MILLION;
      return `${isNegative ? "-" : ""}$${val.toFixed(2)}M`;
    }
    if (abs >= THOUSAND) {
      const val = abs / THOUSAND;
      return `${isNegative ? "-" : ""}$${val.toFixed(2)}K`;
    }

    // Normal range: $0.01 to $999
    if (abs >= 0.01) {
      const fixed = Math.min(10 - Math.floor(Math.log10(abs)) - 1, 8);
      return `${isNegative ? "-" : ""}$${abs.toFixed(Math.max(2, fixed))}`;
    }

    // Very small prices (< 0.01): compact notation like 0.0{7}123
    const str = abs.toFixed(20);
    const match = str.match(/0\.0*([1-9])/);
    if (match) {
      const zerosAfterDecimal = str.indexOf(match[1]) - 2;
      const firstNonZeroDigit = match[1];
      const nextDigits = str.slice(
        str.indexOf(firstNonZeroDigit) + 1,
        str.indexOf(firstNonZeroDigit) + 3,
      );

      if (zerosAfterDecimal >= 9) {
        return `${
          isNegative ? "-" : ""
        }$0.0{${zerosAfterDecimal}}${firstNonZeroDigit}${nextDigits}`;
      }

      const totalDigitsToShow = Math.min(10, zerosAfterDecimal + 3);
      return `${isNegative ? "-" : ""}$${abs.toFixed(totalDigitsToShow)}`;
    }

    // Fallback (should rarely hit)
    return `${isNegative ? "-" : ""}$${abs.toExponential(1)}`;
  };

  return (
    <div className="flex flex-col items-start">
      <div className="flex items-center justify-start gap-2">
        <span className="text-white font-medium text-sm md:text-base whitespace-nowrap">
          {formatPrice(tokenPrice)}
        </span>

        {changePerDay !== undefined && changePerDay !== null && (
          <span className="max-sm:text-xs">
            {formatChangePercent(changePerDay)}
          </span>
        )}
      </div>

      {rating && (
        <div className="max-sm:flex hidden justify-start w-fit items-center mt-1">
          <RatingStars rating={rating} size={20} />
        </div>
      )}
    </div>
  );
};

export default TokenPrice;
