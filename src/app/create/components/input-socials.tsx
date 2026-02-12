"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import { useTokenForm } from "../context/TokenFormContext";
import { motion, AnimatePresence } from "framer-motion";
import { useSearchParams } from "next/navigation";

const SocialsInput: React.FC = () => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const { payload, setPayload } = useTokenForm();
  const searchParams = useSearchParams();

  // Prefill socials from query params if present
  useEffect(() => {
    const twitter = searchParams.get("twitter");
    const telegram = searchParams.get("telegram");
    const website = searchParams.get("website");

    if (twitter || telegram || website) {
      setPayload(({
        twitter: twitter ?? payload.twitter,
        telegram: telegram ?? payload.telegram,
        website: website ?? payload.website,
      }));
    }
  }, [searchParams]);

  return (
    <div className="flex cardthreebg flex-col items-start justify-start w-full rounded-[13px] p-6 space-y-4">
      {/* Desktop version */}
      <div className="hidden sm:block w-full space-y-4">
        <div className="flex items-center justify-between gap-3 w-full">
          <h2 className="text-base font-semibold text-[#00C3FE]">
            Socials (optional)
          </h2>
          <span className="relative sm:hidden mx-1 h-6 w-6 flex items-center justify-center">
            <Image
              alt="Dropdown icon"
              src="/arrow-down.png"
              layout="fill"
              objectFit="contain"
              objectPosition="center"
            />
          </span>
        </div>
        <InputGroup
          label="Twitter"
          value={payload.twitter || ""}
          onChange={(v) => setPayload({ ...payload, twitter: v })}
        />
        <InputGroup
          label="Website"
          value={payload.website || ""}
          onChange={(v) => setPayload({ ...payload, website: v })}
        />
        <InputGroup
          label="Telegram"
          value={payload.telegram || ""}
          onChange={(v) => setPayload({ ...payload, telegram: v })}
        />
      </div>

      {/* Mobile version */}
      <div className="block sm:hidden w-full">
        <div className="flex items-start justify-between gap-3 w-full">
          <h2 className="text-lg font-semibold text-[#00C3FE]">
            Socials (optional)
          </h2>
          <span
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className={`relative mx-1 h-6 w-6 flex items-center justify-center transition-all duration-300 ${
              dropdownOpen ? "rotate-0" : "rotate-180"
            }`}
          >
            <Image
              alt="Toggle dropdown"
              src="/arrow-down.png"
              layout="fill"
              objectFit="contain"
              objectPosition="center"
            />
          </span>
        </div>
        <AnimatePresence>
          {dropdownOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              className="w-full overflow-hidden space-y-4 mt-2"
            >
              <InputGroup
                label="Twitter"
                value={payload.twitter || ""}
                onChange={(v) => setPayload({ ...payload, twitter: v })}
              />
              <InputGroup
                label="Website"
                value={payload.website || ""}
                onChange={(v) => setPayload({ ...payload, website: v })}
              />
              <InputGroup
                label="Telegram"
                value={payload.telegram || ""}
                onChange={(v) => setPayload({ ...payload, telegram: v })}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// Reusable Input Group Component
const InputGroup = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) => (
  <div className="w-full">
    <label className="block mb-1 text-white text-sm">{label}</label>
    <input
      type="url"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={`${label.toLowerCase()} url`}
      className="w-full px-3 py-2 cardthreebg input-border input-bg border rounded-md text-white placeholder:text-[#87DDFF] placeholder:font-normal placeholder:text-xs"
    />
  </div>
);

export default SocialsInput;
