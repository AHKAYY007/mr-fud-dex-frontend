"use client";
import Turnstile from "@/components/feedback/Turnstile";
import { Ref } from "react";

interface CaptchaSectionProps {
  captchaRef: Ref<HTMLDivElement>;
  captchaVerified: boolean;
  setCaptchaVerified: (val: boolean) => void;
}

export default function CaptchaSection({
  captchaRef,
  captchaVerified,
  setCaptchaVerified,
}: CaptchaSectionProps) {
  return (
    <div className="relative w-full h-18 flex items-center justify-center mt-2">
      {!captchaVerified && (
        <div className="absolute inset-0 flex items-center justify-center z-0">
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-[#38B9FF]" />
        </div>
      )}
      <div
        ref={captchaRef}
        className="relative w-full flex items-center justify-center z-10 mt-2"
      >
        <Turnstile onSuccess={() => setCaptchaVerified(true)} />
      </div>
    </div>
  );
}
