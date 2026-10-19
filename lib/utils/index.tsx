import { formatUnits, parseUnits } from "viem";
import toast from "react-hot-toast";

/**
 * Converts a BigNumber or string value from wei (18 decimals) to a readable number string
 * @param value - Value in wei (as BigNumber or string)
 * @param decimals - Defaults to 18
 * @returns string
 */
export function fromWei(
  value: string | bigint | number,
  decimals: number = 18,
): string {
  const bigintValue = typeof value === "bigint" ? value : BigInt(value || 0);
  return formatUnits(bigintValue, decimals);
}

/**
 * Converts a readable number string into wei format (18 decimals)
 * @param value - Human-readable number like "0.5"
 * @param decimals - Defaults to 18
 * @returns string
 */
export function toWei(value: string, decimals: number = 18) {
  // Trim excess decimals safely
  const [whole, fraction = ""] = value.split(".");

  const trimmedFraction = fraction.slice(0, decimals);
  const safeValue = fraction.length > 0 ? `${whole}.${trimmedFraction}` : whole;

  return parseUnits(safeValue, decimals);
}

export function formatWalletAddress(address: string) {
  if (!address) {
    return;
  }
  return `${address.slice(0, 5)}...${address.slice(-4)}`;
}

export const formatDaysAgo = (createdAt: string): string => {
  if (!createdAt || typeof createdAt !== "string") return "Invalid date";

  const parsedDate = new Date(createdAt.trim());
  if (isNaN(parsedDate.getTime())) {
    console.warn("Unparsable date:", createdAt);
    return "Invalid date";
  }

  const now = new Date();
  const diffMs = now.getTime() - parsedDate.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`;
};

export const formatTimeAgo = (createdAt: string): string => {
  if (!createdAt || typeof createdAt !== "string") return "Invalid date";

  const parsedDate = new Date(createdAt.trim());
  if (isNaN(parsedDate.getTime())) {
    console.warn("Unparsable date:", createdAt);
    return "Invalid date";
  }

  const now = new Date();
  const diffMs = now.getTime() - parsedDate.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) return "just now";
  if (diffMinutes < 60)
    return `${diffMinutes} min${diffMinutes !== 1 ? "s" : ""} ago`;
  if (diffHours < 24) return `${diffHours} hr${diffHours !== 1 ? "s" : ""} ago`;
  if (diffDays === 1) return "yesterday";

  return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`;
};

export const copyToClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
  } catch (err) {
    toast.error("Failed to copy");
  }
};

export const formatMarketCap = (
  cap: number | string | undefined | null,
): string => {
  // Handle invalid or missing inputs
  if (
    cap === undefined ||
    cap === null ||
    cap === "" ||
    (typeof cap === "string" && cap.trim() === "")
  ) {
    return "$--";
  }

  let numericCap: number;

  if (typeof cap === "string") {
    numericCap = parseFloat(cap);
    if (isNaN(numericCap) || numericCap < 0) {
      return "$--";
    }
  } else if (typeof cap === "number") {
    if (isNaN(cap) || cap < 0) return "$--";
    numericCap = cap;
  } else {
    return "$--";
  }

  // Explicitly handle zero
  if (numericCap === 0) {
    return "$--";
  }

  // Handle fractional caps between 0 and 1
  if (numericCap > 0 && numericCap < 1) {
    return `$${numericCap.toFixed(2)}`;
  }

  // Thresholds
  const QUINTILLION = 1_000_000_000_000_000_000; // 1e18
  const QUADRILLION = 1_000_000_000_000_000; // 1e15
  const TRILLION = 1_000_000_000_000; // 1e12
  const BILLION = 1_000_000_000; // 1e9
  const MILLION = 1_000_000; // 1e6
  const THOUSAND = 1_000; // 1e3

  // Helper to format with smart decimals
  const formatWithSuffix = (value: number, suffix: string): string => {
    const fixed = value < 10 ? 2 : value < 100 ? 1 : 0;
    return `$${value.toFixed(fixed)}${suffix}`;
  };

  // if (numericCap >= QUINTILLION) {
  //   return formatWithSuffix(numericCap / QUINTILLION, "Q"); // Quintillion
  // }
  if (numericCap >= QUADRILLION) {
    return "$--"; // Quadrillion
  }
  if (numericCap >= TRILLION) {
    return formatWithSuffix(numericCap / TRILLION, "T");
  }
  if (numericCap >= BILLION) {
    return formatWithSuffix(numericCap / BILLION, "B");
  }
  if (numericCap >= MILLION) {
    const millions = numericCap / MILLION;
    const fixed = millions < 10 ? 2 : 1;
    return `$${millions.toFixed(fixed)}M`;
  }
  if (numericCap >= THOUSAND) {
    const thousands = numericCap / THOUSAND;
    const fixed = thousands < 10 ? 1 : 0;
    return `$${thousands.toFixed(fixed)}K`;
  }

  // Small caps >= 1 but < 1000: show full number with commas
  return `$${Math.floor(numericCap).toLocaleString()}`;
};

export function formatDateToCustom(dateString: string): string {
  const date = new Date(dateString);

  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const month = months[date.getMonth()];
  const day = String(date.getDate()).padStart(2, "0");
  const year = date.getFullYear();

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return `${month} ${day} ${year} ${hours}:${minutes}:${seconds}`;
}

export function formatSmallNumber(num: number): string {
  const full = num.toFixed(20); // high precision
  const parts = full.split(".");
  const decimalPart = parts[1] ?? "";

  const leadingZerosMatch = decimalPart.match(/^0*/);
  const leadingZeros = leadingZerosMatch?.[0].length ?? 0;

  if (leadingZeros > 4) {
    const significant = decimalPart
      .slice(leadingZeros)
      .replace(/0+$/, "")
      .slice(0, 3);

    return `0.0{${leadingZeros}}${significant}`;
  }

  return num.toString();
}

export function formatDateMMDDYYYY(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;

  if (isNaN(date.getTime())) {
    return "Invalid Date";
  }

  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const year = date.getFullYear();

  return `${month}/${day}/${year}`;
}

export function generateFakeTxHash() {
  const chars = "abcdef0123456789";
  let hash = "0x";
  for (let i = 0; i < 64; i++) {
    hash += chars[Math.floor(Math.random() * chars.length)];
  }
  return hash;
}
export function generateFakeAddress() {
  const chars = "abcdef0123456789";
  let address = "0x";
  for (let i = 0; i < 40; i++) {
    address += chars[Math.floor(Math.random() * chars.length)];
  }
  return address;
}

export function formatChangePercent(
  change: number | string,
): React.ReactElement {
  let num: number;

  if (typeof change === "number") {
    num = change;
  } else if (typeof change === "string") {
    num = parseFloat(change);
    if (isNaN(num)) num = 0;
  } else {
    num = 0;
  }

  if (num > 1_000_000) {
    num = 0;
  }

  // Guard against 0, NaN, Infinity, -Infinity
  if (num === 0 || !isFinite(num)) {
    return <span></span>;
  }

  const isPositive = num > 0;
  const priceColor = isPositive ? "text-green-500" : "text-red-500";
  const sign = isPositive ? "+" : "";

  return <span className={priceColor}>{`${sign}${num.toFixed(2)}%`}</span>;
}

export function formatNumberToLocaleString(
  num: number | string | undefined | null,
): string {
  if (num === undefined || num === null || num === "") {
    return "0";
  }
  if (typeof num === "string") {
    const numericValue = Number(num);
    if (isNaN(numericValue)) {
      return num.toString();
    }
    return numericValue.toLocaleString();
  }
  return num.toLocaleString();
}

export function formatNumber(num: number, precision = 5) {
  if (num === undefined || num === null || isNaN(num)) {
    return "-";
  }
  if (num === 0) return "0";

  const absNum = Math.abs(num);
  let formatted;

  if (absNum < 1e-1) {
    // For very small numbers, use exponential then convert to fixed
    formatted = num.toExponential(precision - 1);
    const [mantissa, exponent] = formatted.split("e");
    formatted = (
      parseFloat(mantissa) * Math.pow(10, parseInt(exponent))
    ).toFixed(precision);
  } else {
    // For regular numbers, round to precision digits total
    const digitsBeforeDecimal = Math.floor(Math.log10(absNum)) + 1;
    const decimalPlaces = Math.max(precision - digitsBeforeDecimal, 0);
    formatted = num.toFixed(decimalPlaces);
  }

  // Remove trailing zeros and unnecessary decimal point
  const numString = parseFloat(formatted).toString();
  return parseFloat(numString);
}

export function getContrastYIQ(color: string): string {
  const rgb = color.match(/\d+/g);
  if (!rgb || rgb.length < 3) {
    // Fallback to black if parsing fails
    return "#000";
  }

  const [r, g, b] = rgb.map(Number);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 128 ? "#000" : "#fff";
}

export function formatToTwoDecimalsRoundedUp(input: number | string): string {
  const num = typeof input === "string" ? parseFloat(input) : input;

  if (isNaN(num)) return "0.00";

  // If it's less than 1, treat it as a fractional number
  if (Math.abs(num) < 1) {
    const rounded = Math.ceil(num * 1e7) / 1e7; // round up to 7 decimals
    return rounded.toFixed(6);
  }

  // For whole numbers or large decimals
  const rounded = Math.ceil(num * 100) / 100;
  return rounded.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Converts any number or string representation to a plain decimal string,
 * completely avoiding scientific notation (e.g. 1e-7 -> 0.0000001).
 */
export function toPlainString(num: number | string | undefined | null): string {
  if (num === undefined || num === null) return "";
  const str = String(num).trim();
  if (!str) return "";
  if (!str.toLowerCase().includes("e")) {
    return str;
  }

  const [lead, expStr] = str.toLowerCase().split("e");
  const exp = parseInt(expStr, 10);
  if (isNaN(exp)) return str;

  const isNegative = lead.startsWith("-");
  const unsignedLead = isNegative ? lead.slice(1) : lead;
  const [intPart, decPart = ""] = unsignedLead.split(".");
  const fullDigits = intPart + decPart;
  let decIndex = intPart.length + exp;

  if (decIndex <= 0) {
    const leadingZeros = "0".repeat(Math.abs(decIndex));
    return (isNegative ? "-" : "") + "0." + leadingZeros + fullDigits;
  } else if (decIndex >= fullDigits.length) {
    const trailingZeros = "0".repeat(decIndex - fullDigits.length);
    return (isNegative ? "-" : "") + fullDigits + trailingZeros;
  } else {
    return (
      (isNegative ? "-" : "") +
      fullDigits.slice(0, decIndex) +
      "." +
      fullDigits.slice(decIndex)
    );
  }
}

/**
 * Returns dynamic Tailwind text size classes based on digit length
 * so values never overflow or get clipped in input fields.
 */
export function getDynamicFontSize(
  val: string | number | undefined | null,
): string {
  const str = toPlainString(val);
  const len = str.length;
  if (len <= 8) return "text-[30px] leading-[36px]";
  if (len <= 11) return "text-[24px] leading-[30px]";
  if (len <= 14) return "text-[20px] leading-[26px]";
  if (len <= 18) return "text-[16px] leading-[22px]";
  if (len <= 24) return "text-[13px] leading-[18px]";
  return "text-[11px] leading-[15px]";
}

/**
 * Formats a market price according to specification:
 * - When the value is large (>= 1): Show to 3 decimal places.
 * - When the value is small (< 1): Keep the leading zeros in front, without scientific "e" notation.
 */
export function formatMarketPrice(
  val: number | string | undefined | null,
): string {
  if (val === undefined || val === null || val === "") return "0.00";
  const num = typeof val === "string" ? parseFloat(val) : val;
  if (isNaN(num) || num <= 0) return "0.00";

  if (num >= 1) {
    return num.toLocaleString("en-US", {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
  }

  return toPlainString(num.toString());
}
