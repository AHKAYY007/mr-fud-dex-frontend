import toast from "react-hot-toast";

export function formatErrorMessage(
  error: unknown,
  fallback = "An unexpected error occurred. Please try again.",
) {
  if (!error) return fallback;

  let raw = "";
  if (error instanceof Error) {
    raw = error.message;
  } else if (typeof error === "string") {
    raw = error;
  } else if (typeof error === "object" && error !== null) {
    if ("message" in error) {
      const msg = Reflect.get(error, "message");
      if (Array.isArray(msg)) {
        raw = msg.join(", ");
      } else if (typeof msg === "string") {
        raw = msg;
      }
    }
  }

  if (!raw || raw.trim().length === 0) {
    return fallback;
  }

  const lower = raw.toLowerCase();

  // User rejection or wallet cancellation
  if (
    lower.includes("user rejected") ||
    lower.includes("user denied") ||
    lower.includes("rejected the request") ||
    lower.includes("signature request was rejected")
  ) {
    return "Action was cancelled in your wallet.";
  }

  // KyberSwap limit order makingAmount / unencumbered balance check
  if (
    lower.includes("makingamount") ||
    lower.includes("input is out of range")
  ) {
    return "Insufficient unreserved token balance. You have other open limit orders committing your balance, or need to unwrap/deposit more tokens.";
  }

  // Rate limiting
  if (
    lower.includes("429") ||
    lower.includes("too many requests") ||
    lower.includes("rate limit")
  ) {
    return "Aggregator rate limit reached. Please wait a moment before trying again.";
  }

  // Server waking / gateway timeouts
  if (
    lower.includes("502") ||
    lower.includes("503") ||
    lower.includes("504") ||
    lower.includes("waking up") ||
    lower.includes("bad gateway") ||
    lower.includes("service unavailable")
  ) {
    return "Limit Swap server is warming up from idle. Please retry in a few moments.";
  }

  // Slippage / price movement
  if (
    lower.includes("insufficient_output_amount") ||
    lower.includes("return amount is not enough") ||
    lower.includes("slippage")
  ) {
    return "Price shifted during execution. Try slightly increasing your slippage tolerance.";
  }

  // Gas estimation or gas limit
  if (
    lower.includes("insufficient funds for gas") ||
    lower.includes("gas required exceeds allowance") ||
    lower.includes("gas")
  ) {
    if (lower.includes("funds") || lower.includes("balance")) {
      return "Insufficient BNB to cover gas fees for this transaction.";
    }
  }

  // Truncate unsightly verbose RPC hex dumps or long stack traces
  if (raw.length > 140) {
    const periodIdx = raw.indexOf(". ");
    if (periodIdx > 10 && periodIdx < 120) {
      return raw.slice(0, periodIdx + 1);
    }
    return `${raw.slice(0, 137)}...`;
  }

  return raw;
}

export function handleError(
  error: unknown,
  defaultMessage = "An error occurred",
) {
  const formatted = formatErrorMessage(error, defaultMessage);
  toast.error(formatted);
  return formatted;
}
