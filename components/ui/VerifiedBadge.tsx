import React from "react";

interface VerifiedBadgeProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  showText?: boolean;
}

export default function VerifiedBadge({
  size = "sm",
  className = "",
  showText = false,
}: VerifiedBadgeProps) {
  const sizeClasses = {
    sm: "w-3.5 h-3.5",
    md: "w-4 h-4",
    lg: "w-5 h-5",
  };

  const iconSizes = {
    sm: "w-2 h-2",
    md: "w-2.5 h-2.5",
    lg: "w-3 h-3",
  };

  return (
    <span
      title="Verified by Mr. FUD"
      className={`inline-flex items-center gap-1 shrink-0 select-none ${className}`}
    >
      <span
        className={`${sizeClasses[size]} rounded-full bg-[#00C950] flex items-center justify-center shadow-[0_0_8px_rgba(0,201,80,0.4)]`}
      >
        <svg
          className={`${iconSizes[size]} text-black fill-current stroke-current`}
          viewBox="0 0 24 24"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </span>
      {showText && (
        <span className="text-[10px] font-bold text-[#00C950] uppercase tracking-wider">
          Verified
        </span>
      )}
    </span>
  );
}
