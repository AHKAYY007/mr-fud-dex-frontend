"use client";
/* eslint-disable no-restricted-syntax -- Web3 contract reads and API responses require type assertions */
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useInView } from "react-intersection-observer";
import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAccount, useBalance } from "wagmi";

// Contexts
import { useTokenForm } from "../context/TokenFormContext";
import { useCampaignForm } from "../context/campaignFormContext";
import { useImageContext } from "../context/ImageContext";
import { useBannerImageContext } from "../context/BannerImageContext";
import { useTokens } from "@/context/TokensContext";
import { useCampaigns } from "@/context/campaignsContext";

// Hooks
import { useCreateCurve } from "@/web3/hooks/mr-fud/useCreateCurve";
import { useCreateCountdown } from "@/web3/hooks/mr-fud/useCreateCountdown";
import { useAdvertFee } from "@/web3/hooks/mr-fud/useReadAdvertFee";
import { usePublicClient } from "wagmi";
import { checkTxStatus } from "@/web3/hooks/mr-fud/checkTransactionStatus";
import { getBoughtAmountFromTx } from "@/web3/hooks/mr-fud/useBoughtAmountFromTx";
import { getInitialBuyAmountFromCreateCurve } from "@/web3/hooks/mr-fud/getInitialBuyAmountFromCreateCurve";
import { formatUnits } from "viem";
import { buyToken } from "@/lib/api";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";

// Services
import { createTokenWithCurve } from "@/lib/services/tokenService";
import { createCampaignWithCountdown } from "@/lib/services/campaignService";

// Utils
import { fromWei, toWei } from "@/lib/utils";

// Components
import CurrencySelector from "./currencySelector";
import HardcapSelector from "./hardcapSelector";
import CreateButton from "./createButton";
import CaptchaSection from "./captchaSection";

interface Currency {
  name: "BNB" | "ETH";
  image: string;
  hardCap: number[];
  chain: "BSC" | "ETH";
}

export default function CreateCoinModal({
  onClose,
  isVisible,
}: {
  onClose: () => void;
  isVisible: boolean;
}) {
  const { ref: captchaRef } = useInView({ triggerOnce: false, threshold: 0.1 });

  const { address } = useAccount();
  const { payload, setPayload, resetPayload } = useTokenForm();
  const { campaignPayload } = useCampaignForm();
  const modalRef = useRef<HTMLDivElement>(null);

  const [tokenCurve, setTokenCurve] = useState<`0x${string}` | "">("");
  const [tokenAmount] = useState<number>(0);
  const [bnbAmount, setBnbAmount] = useState<string>("0");
  const [captchaVerified, setCaptchaVerified] = useState<boolean>(false);
  const [selectedCurrency, setSelectedCurrency] = useState<"BNB" | "ETH">(
    "BNB",
  );
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedHardCap, setSelectedHardCap] = useState<number>(
    selectedCurrency === "BNB" ? 10 : 0.1,
  );

  const pathName = usePathname();
  const router = useRouter();
  const isCampaign = pathName === "/create/campaign";

  const { file } = useImageContext();
  const { bannerImage } = useBannerImageContext();
  const { refetchTokens } = useTokens();
  const { advertFee } = useAdvertFee();
  const { createCountdown } = useCreateCountdown();
  const { createCurve } = useCreateCurve();
  const { refetchCampaigns } = useCampaigns();

  const { data: balanceData } = useBalance({ address });
  const userBalance = balanceData?.formatted ?? "0";
  const publicClient = usePublicClient();

  const currencies: Currency[] = [
    {
      name: "BNB",
      image: "/IMG_5135 1.png",
      hardCap: [0.1, 5, 10, 20],
      chain: "BSC",
    },
    {
      name: "ETH",
      image: "/eth.png",
      hardCap: [0.01, 0.5, 1, 2],
      chain: "ETH",
    },
  ];

  // Handle Token Creation
  const handleCreateToken = async () => {
    if (!file) return;
    if (!publicClient) {
      toast.error("Public client not available");
      return;
    }
    setIsLoading(true);
    try {
      await toast.promise(
        (async () => {
          const { finalPayload, txHash, amountInToken, price, value } =
            await createTokenWithCurve(
              { file, createCurve, toWei },
              payload,
              selectedHardCap,
              bnbAmount,
            );
          setTokenCurve(finalPayload.curveAddress);

          // Verify transaction success
          const success = await checkTxStatus(txHash, publicClient);
          if (!success) throw new Error("Transaction reverted");

          // Only call buyToken API if there was an actual buy (bnbAmount > 0)
          if (Number(bnbAmount) > 0) {
            // Get actual bought amount from create curve transaction
            const boughtAmount = await getInitialBuyAmountFromCreateCurve(
              txHash,
              finalPayload.creatorWallet as `0x${string}`,
              publicClient,
            );

            if (!boughtAmount) {
              throw new Error(
                "Failed to get actual bought amount from transaction",
              );
            }

            const actualBnbAmount = Number(bnbAmount);
            const actualTokenAmount = Number(formatUnits(boughtAmount, 18));

            // Calculate actual price based on the transaction
            const actualPrice =
              actualTokenAmount > 0 ? actualBnbAmount / actualTokenAmount : 0;

            const bnbPrice = await getBNBPrice();
            const actualValue = actualBnbAmount * bnbPrice;

            // console.log("📊 Buy API payload:", {
            //   txHash,
            //   wallet: finalPayload.creatorWallet,
            //   tokenAddress: finalPayload.contractAddress,
            //   amountInChainCurrency: actualBnbAmount,
            //   amountInToken: actualTokenAmount,
            //   price: actualPrice,
            //   value: actualValue,
            //   referredBy: null,
            //   chain: finalPayload.chain,
            // });

            // console.log("💰 Price calculation details:", {
            //   bnbAmount: actualBnbAmount,
            //   tokenAmount: actualTokenAmount,
            //   calculatedPrice: actualPrice,
            //   originalPrice: price,
            // });

            // Validate payload before sending
            if (!actualTokenAmount || actualTokenAmount <= 0) {
              throw new Error(`Invalid token amount: ${actualTokenAmount}`);
            }
            if (!actualBnbAmount || actualBnbAmount <= 0) {
              throw new Error(`Invalid BNB amount: ${actualBnbAmount}`);
            }
            if (!actualPrice || actualPrice <= 0) {
              throw new Error(`Invalid price: ${actualPrice}`);
            }
            if (!finalPayload.contractAddress) {
              throw new Error("Missing contract address");
            }
            if (!finalPayload.creatorWallet) {
              throw new Error("Missing creator wallet");
            }
            if (!txHash) {
              throw new Error("Missing transaction hash");
            }

            const buyResult = await buyToken({
              txHash,
              wallet: finalPayload.creatorWallet,
              tokenAddress: finalPayload.contractAddress,
              amountInChainCurrency: actualBnbAmount,
              amountInToken: actualTokenAmount,
              price: actualPrice,
              value: actualValue,
              referredBy: null,
              chain: finalPayload.chain,
            });

            if (!buyResult.success) {
              console.error("❌ Buy API failed:", buyResult.error);
              throw new Error(
                `Backend sync failed: ${buyResult.error || "Unknown error"}`,
              );
            }

            console.log("✅ Buy API success:", buyResult.data);
          }

          resetPayload();
          refetchTokens();
          router.push(`/token/${finalPayload.contractAddress}`);
          onClose();
        })(),
        {
          loading: "Creating token...",
          success: "Token created successfully",
          error: "Token creation failed",
        },
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Campaign Creation
  const handleCreateCampaign = async () => {
    if (!file || !bannerImage) return;
    if (!advertFee) {
      toast.error("Advert fee not available. Please try again.");
      return;
    }
    setIsLoading(true);
    try {
      await toast.promise(
        (async () => {
          const { finalPayload } = await createCampaignWithCountdown(
            payload,
            campaignPayload,
            advertFee.toString(),
            createCountdown, // pass the function, not invocation
            file,
            bannerImage,
          );
          refetchCampaigns();
          onClose();
          router.push("/campaigns");
        })(),
        {
          loading: "Creating campaign...",
          success: "Campaign created successfully",
          error: "Campaign creation failed",
        },
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = isCampaign ? handleCreateCampaign : handleCreateToken;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        modalRef.current &&
        e.target instanceof Node &&
        !modalRef.current.contains(e.target)
      ) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#0077D3] bg-opacity-60 flex items-center justify-center transition-opacity duration-300 ${
        isVisible
          ? "opacity-100 pointer-events-auto"
          : "opacity-0 pointer-events-none"
      }`}
    >
      <AnimatePresence>
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          ref={modalRef}
          className="box-bg mx-4 p-6 rounded-lg w-full max-w-sm text-white overflow-hidden"
        >
          {!isCampaign && (
            <>
              <p className="text-base mb-2">
                Choose how many [DES] you want to buy (optional)
              </p>
              <p className="text-sm mb-4">
                Tip: Buying a small amount helps protect your coin from snipers.
              </p>
              <CurrencySelector
                bnbAmount={bnbAmount}
                setBnbAmount={setBnbAmount}
                selectedCurrency={selectedCurrency}
                setSelectedCurrency={setSelectedCurrency}
                currencies={currencies}
                userBalance={userBalance}
                setPayload={(updates) => setPayload(updates)}
                dropdownOpen={dropdownOpen}
                setDropdownOpen={setDropdownOpen}
              />
              {Number(bnbAmount) > 0 && (
                <p className="pb-3">
                  You receive min:{" "}
                  {Math.round(
                    (Number(bnbAmount) / 0.000002) * 500 * 3,
                  ).toLocaleString()}{" "}
                  {"$"}
                  {payload.ticker}
                </p>
              )}

              <HardcapSelector
                selectedCurrency={selectedCurrency}
                selectedHardCap={selectedHardCap}
                setSelectedHardCap={setSelectedHardCap}
                currencies={currencies}
              />
            </>
          )}

          {isCampaign && (
            <>
              <p className="text-base mb-2">
                Please ensure all information is correct. This deployment is not
                editable.
              </p>
              <div className="text-base text-[#00C3FE] font-semibold">
                {advertFee ? (
                  `Countdown fee: ${fromWei(advertFee.toString(), 18)} BNB`
                ) : (
                  <div className="loader" />
                )}
              </div>
            </>
          )}

          <CreateButton
            disabled={
              !captchaVerified || isLoading || (isCampaign && !advertFee)
            }
            isLoading={isLoading}
            handleSubmit={handleSubmit}
          />

          <CaptchaSection
            captchaRef={captchaRef}
            captchaVerified={captchaVerified}
            setCaptchaVerified={setCaptchaVerified}
          />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
