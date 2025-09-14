"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";


function Page() {
  const [step, setStep] = useState<"initial" | "notEligible" | "criteria">(
    "initial"
  );
  const [walletAddress, setWalletAddress] = useState("");


  const handleCheck = () => {
    const isEligible = false; // Replace with actual logic
    setStep(isEligible ? "initial" : "notEligible");
  };

  const cardVariants = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -20 },
  };

  const getCardHeight = () => {
    switch (step) {
      case "initial":
        return "h-80";
      case "notEligible":
        return "h-80";
      case "criteria":
        return "min-h-[32rem]"; // taller for eligibility rules
    }
  };

  const getCatImage = () => {
    switch (step) {
      case "notEligible":
        return "/sad cat 1.png";
      case "criteria":
        return "/Cat 11.png";
      default:
        return "/Cat 1.png";
    }
  };

  const renderCardContent = () => {
    switch (step) {
      case "initial":
        return (
          <motion.div
            key="initial"
            variants={cardVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.4 }}
            className="w-full flex flex-col items-center"
          >
            <h1 className="text-center GasoekOne-Regular text-lg sm:text-xl font-normal mb-2 z-10">
              Check your airdrop eligibility
            </h1>
            <p className="text-center mx-auto sm:w-[70%] text-sm font-extralight mb-6 z-10">
              {`Enter your wallet address to see if you're one of the chosen degens to receive our juicy airdrop.`}
            </p>

            <div className="flex flex-col items-center w-full gap-4 z-10">
              <input
                type="text"
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
                placeholder="Enter your wallet address (0x...)"
                className="w-full max-w-lg px-4 py-2 rounded-md bg-[#1F1F1F] text-white border border-[#38B9FF] placeholder:text-[#888] focus:outline-none"
              />
              <button
                onClick={handleCheck}
                disabled={!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)}
                className={`px-6 py-3 text-xs font-medium rounded-full transition-class bg-[#00C3FE] ${
                  /^0x[a-fA-F0-9]{40}$/.test(walletAddress)
                    ? " hover:bg-[#00c3febc] text-white"
                    : " text-gray-300 cursor-not-allowed"
                }`}
              >
                Check Availability
              </button>
            </div>
          </motion.div>
        );

      case "notEligible":
        return (
          <motion.div
            key="notEligible"
            variants={cardVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.4 }}
            className="lg:w-[70%] sm:w-[80%] w-full flex flex-col items-start"
          >
            <h1 className="text-left GasoekOne-Regular text-lg sm:text-xl font-normal mb-2 z-10">
              Sorry, You are not eligible this time!
            </h1>
            <p className="text-left sm:w-[70%] text-sm font-extralight mb-6 z-10">
              Eligibility is based on specific wallet activity or community
              engagement. Make sure your wallet is connected and active, and
              check back regularly for future airdrop campaigns.
            </p>
            <button
              onClick={() => setStep("criteria")}
              className="px-6 py-4 text-left w-full bg-[#00C3FE] hover:bg-[#00c3febc] text-xs font-semibold transition-class text-white rounded-[7px] z-10"
            >
              View Eligibility Criteria
            </button>
          </motion.div>
        );

      case "criteria":
        return (
          <motion.div
            key="criteria"
            variants={cardVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.4 }}
            className="w-full flex flex-col items-center"
          >
            <h1 className="text-center GasoekOne-Regular text-lg sm:text-xl font-normal mb-2 z-10">
              Eligibility Rules
            </h1>
            <ul className="text-sm font-extralight mb-6 z-10">
              <li>
                Top-20 Trader
                <ul className="list-disc list-inside ml-4">
                  <li>
                    Rank among the top 20 traders by monthly trading volume on
                    our bonding curve.
                  </li>
                  <li>
                    Wallet must have interacted with our protocol before March
                    2025
                  </li>
                  <li>Minimum of 3 transactions</li>
                  <li>Holding at least 100 $JUICE tokens</li>
                </ul>
              </li>
              <li>
                Referral Rewards
                <ul className="list-disc list-inside ml-4">
                  <li>
                    Earn referral bonuses—your total referral rewards count
                    toward qualification.
                  </li>
                </ul>
              </li>
              <li>
                Club Membership
                <ul className="list-disc list-inside ml-4">
                  <li>
                    Be the creator of a project launched on our bonding-curve
                    platform.
                  </li>
                </ul>
              </li>
              <li>
                Social & Community
                <ul className="list-disc list-inside ml-4">
                  <li>
                    Promote the pad on social platforms and write publications
                    about the launchpad.
                  </li>
                  <li>More followers = more points.</li>
                </ul>
              </li>
              <li>
                Curve Token Milestone
                <ul className="list-disc list-inside ml-4">
                  <li>
                    Accumulate more tokens on the curve by buying and holding
                    different projects.
                  </li>
                </ul>
              </li>
            </ul>
            <button
              onClick={() => setStep("initial")}
              className="px-6 py-3 bg-[#00C3FE] hover:bg-[#00c3febc] text-xs font-medium transition-class text-white rounded-full"
            >
              Back to Check
            </button>
          </motion.div>
        );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="relative flex w-fit items-center mt-44 mb-4 md:my-16 justify-center"
    >
      {/* Conditional Cat Image */}
      <div className="absolute md:static md:mr-[-60px] md:z-20 w-64 md:w-80 lg:w-96 -top-60 md:top-auto md:-left-10">
        <Image
          src={getCatImage()}
          alt="Cat"
          width={384}
          height={384}
          className="object-contain"
        />
      </div>

      {/* Card Wrapper */}
      <div className="relative z-10 my-auto w-fit overflow-hidden max-w-2xl p-[1px] rounded-[18px] card-gradient-wrapper-thin md:ml-0 ml-auto mr-auto">
        {/* Blurred gradients */}
        <div className="absolute -top-32 sm:-top-20 -right-32 sm:-right-20 w-72 h-72 rounded-full bg-[#297A37] opacity-60 blur-2xl pointer-events-none z-0" />
        <div className="absolute -left-32 -bottom-32 sm:-bottom-20 sm:-left-20 w-72 h-72 rounded-full bg-[#297A37] opacity-60 blur-2xl pointer-events-none z-0" />

        {/* Animated Card Content */}
        <div
          className={`w-full px-8 bg-[#141414] ${getCardHeight()} flex flex-col items-center justify-center py-12 rounded-[17px] bg-no-repeat bg-cover bg-center text-white`}
          style={{ backgroundImage: "url('/texture-2.png')" }}
        >
          <AnimatePresence mode="wait">{renderCardContent()}</AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

export default Page;
