"use client";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import AntiGeetToggle from "./anti-geet-toggle";
import { useTokenForm } from "../context/TokenFormContext";
import { useRouter } from "next/navigation";

function Form() {
  const { payload, setPayload } = useTokenForm();
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const name = searchParams.get("name");
    const ticker = searchParams.get("ticker");
    const description = searchParams.get("description");

    // Only update if values exist
    if (name || ticker || description) {
      setPayload({
        name: name ?? payload.name,
        ticker: ticker ?? payload.ticker,
        description: description ?? payload.description,
      });
    }
  }, []);

  useEffect(() => {
    if (searchParams.toString()) {
      router.replace("/create/token");
    }
  }, []);

  return (
    <div className="max-w-4xl w-full mx-auto text-[#F8F8F8]">
      <div className="border my-6 input-border cardthreebg rounded-[10px] p-6 space-y-4">
        {/* Coin Name & Ticker */}
        <div className="flex flex-col gap-4 md:flex-row">
          <div className="flex-1">
            <label className="block mb-3 text-[#F8F8F8] font-medium text-sm">
              Coin Name
            </label>
            <input
              type="text"
              value={payload.name}
              onChange={(e) => setPayload({ ...payload, name: e.target.value })}
              className="w-full border input-border input-bg rounded-md px-3 py-2 placeholder:text-[#38B9FF] placeholder:text-xs placeholder:font-normal"
              placeholder="name your coin"
              title="name"
            />
          </div>
          <div className="flex-1">
            <label className="block mb-3 text-[#F8F8F8] font-medium text-sm">
              Ticker
            </label>
            <input
              type="text"
              value={payload.ticker}
              onChange={(e) =>
                setPayload({ ...payload, ticker: e.target.value })
              }
              className="w-full border input-border rounded-md input-bg px-3 py-2 placeholder:text-[#38B9FF] placeholder:text-xs placeholder:font-normal"
              title="ticker"
              placeholder="add a coin ticker (e.g. Pepe)"
            />
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block mb-3 text-[#F8F8F8] font-medium text-sm">
            Description
          </label>
          <textarea
            rows={4}
            value={payload.description}
            onChange={(e) =>
              setPayload({ ...payload, description: e.target.value })
            }
            className="w-full border input-border rounded-md input-bg px-3 py-2 resize-none"
            title="description"
          ></textarea>
        </div>

        <AntiGeetToggle />
      </div>
    </div>
  );
}

export default Form;
