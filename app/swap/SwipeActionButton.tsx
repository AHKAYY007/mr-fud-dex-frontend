"use client";

import { useEffect, useRef, useState } from "react";

interface SwipeActionButtonProps {
  label: string;
  pendingLabel: string;
  onAction: () => void | Promise<void>;
  isPending?: boolean;
  disabled?: boolean;
  hint?: string;
}

const KNOB_WIDTH = 61;
const COMPLETE_THRESHOLD = 0.85;

export default function SwipeActionButton({
  label,
  pendingLabel,
  onAction,
  isPending = false,
  disabled = false,
  hint = "Slide the arrow across to confirm",
}: SwipeActionButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const startDragRef = useRef(0);
  const dragXRef = useRef(0);
  const pendingRef = useRef(isPending);
  const actionLockedRef = useRef(false);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [dragX, setDragX] = useState(0);
  const [maxX, setMaxX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [wasPending, setWasPending] = useState(isPending);

  const locked = isPending;

  if (isPending !== wasPending) {
    setWasPending(isPending);
    if (!isPending) {
      setDragX(0);
    }
  }

  useEffect(() => {
    const measure = () => {
      const width = containerRef.current?.clientWidth ?? 0;
      setMaxX(Math.max(width - KNOB_WIDTH, 0));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    pendingRef.current = isPending;
    if (!isPending) {
      actionLockedRef.current = false;
    }
  }, [isPending]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, []);

  const showSwipeHint = () => {
    setShowHint(true);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => setShowHint(false), 2600);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || locked || actionLockedRef.current) return;
    showSwipeHint();
    const width = containerRef.current?.clientWidth ?? 0;
    const nextMax = Math.max(width - KNOB_WIDTH, 0);
    setMaxX(nextMax);
    dragXRef.current = dragX;
    startXRef.current = event.clientX;
    startDragRef.current = dragXRef.current;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || disabled || locked) return;
    const next = Math.min(
      Math.max(startDragRef.current + (event.clientX - startXRef.current), 0),
      maxX,
    );
    dragXRef.current = next;
    setDragX(next);
    if (next > 4) setShowHint(false);
  };

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (maxX > 0 && dragXRef.current >= maxX * COMPLETE_THRESHOLD) {
      if (actionLockedRef.current) return;
      actionLockedRef.current = true;
      dragXRef.current = maxX;
      setDragX(maxX);
      setShowHint(false);
      onAction();
      setTimeout(() => {
        if (!pendingRef.current) {
          actionLockedRef.current = false;
          dragXRef.current = 0;
          setDragX(0);
        }
      }, 1200);
      return;
    }

    dragXRef.current = 0;
    setDragX(0);
    showSwipeHint();
  };

  const handlePointerCancel = () => {
    setIsDragging(false);
    if (!locked) {
      dragXRef.current = 0;
      setDragX(0);
    }
  };

  return (
    <div className="relative w-full">
      {showHint && !locked && (
        <div className="absolute -top-11 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-3 py-2 text-[10px] font-medium text-[#013253] shadow-lg animate-in fade-in slide-in-from-bottom-1 duration-150">
          {hint}
          <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-white" />
        </div>
      )}

      <div
        ref={containerRef}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-disabled={disabled || locked}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={handlePointerCancel}
        className={`w-full h-[45px] rounded-[29px] bg-[#013253] relative flex items-center justify-center overflow-hidden touch-none select-none ${
          disabled || locked ? "cursor-not-allowed" : "cursor-grab"
        }`}
      >
        <div
          className="absolute top-0 bottom-0 w-[61px] h-[45px] rounded-[31px] flex items-center justify-center pointer-events-none z-10 shadow-sm"
          style={{
            left: locked ? maxX : dragX,
            transition: isDragging ? "none" : "left 0.28s ease-out",
            backgroundColor: locked ? "#9CA3AF" : "#FFFFFF",
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            strokeWidth="2"
            className={locked ? "text-[#4B5563]" : "text-[#38B9FF]"}
          >
            <path
              d="M14.43 5.93L20.5 12L14.43 18.07M3.5 12H20.33"
              stroke="currentColor"
              strokeWidth="2"
              strokeMiterlimit="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <span
          className={`font-inter text-[18px] font-medium leading-[28px] tracking-[-0.45px] z-0 select-none px-16 ${
            disabled || locked ? "text-[#2F6786]" : "text-white"
          }`}
        >
          {locked ? pendingLabel : label}
        </span>
      </div>
    </div>
  );
}
