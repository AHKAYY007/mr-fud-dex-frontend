"use client";
import { useState } from "react";
import { AiOutlineInfoCircle } from "react-icons/ai";
import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";

export default function LaunchpadInfoButton() {
  const [isOpen, setIsOpen] = useState(false);
  const pathName = usePathname();
  const isTokenPage = !pathName.startsWith("/campaign");

  const handleOverlayClick = () => setIsOpen(false);
  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) =>
    e.stopPropagation();

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 bg-gray-800 text-white p-3 rounded-full shadow-lg hover:bg-gray-900 transition"
        aria-label="Launchpad Info"
      >
        <AiOutlineInfoCircle size={24} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed inset-0 z-10000 p-4 bg-[#000000b8] flex items-center justify-center"
            onClick={handleOverlayClick}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              onClick={handleCardClick}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="relative z-10 my-auto mx-auto w-fit  overflow-hidden max-w-2xl p-px rounded-[18px] card-gradient-wrapper-thin"
            >
              {/* Blurred gradients */}
              <div className="absolute -top-32 sm:-top-20 -right-32 sm:-right-20 w-72 h-72 rounded-full bg-[#297A37] opacity-60 blur-2xl pointer-events-none z-0" />
              <div className="absolute -left-32 -bottom-32 sm:-bottom-20 sm:-left-20 w-72 h-72 rounded-full bg-[#297A37] opacity-60 blur-2xl pointer-events-none z-0" />

              {/* Animated Card Content */}
              <div
                className={`w-full px-8 bg-[#141414]  flex flex-col items-center justify-center py-12 rounded-[17px] bg-no-repeat bg-cover bg-center text-white`}
                style={{ backgroundImage: "url('/texture-2.png')" }}
              >
                <motion.div
                  key="criteria"
                  animate="animate"
                  exit="exit"
                  transition={{ duration: 0.4 }}
                  className="w-full flex flex-col items-center"
                >
                  <h1 className="text-center GasoekOne-Regular text-lg sm:text-xl font-normal mb-2 z-10">
                    🚀 How It Works
                  </h1>

                  {isTokenPage ? (
                    <div className="z-1000">
                      <ul className="list-disc list-inside ml-4">
                        <li>Customize name, symbol, Descriptions and logo</li>
                        <li>
                          Choose the chain and THE Curve target 10 BNB, 20 BNB,
                          ETC
                        </li>
                        <li>Off or ON Antifud</li>
                        <li>Fill your Socials</li>
                        <li>Launch the TOKEN</li>
                      </ul>
                      <p className="font-semibold">Your token page is live!.</p>
                    </div>
                  ) : (
                    <div className="z-1000">
                      <ul className="list-disc list-inside ml-4">
                        <li>
                          Customize name, symbol, Descriptions,logo and banner
                        </li>
                        <li>
                          Choose the chain and the Curve target 10 BNB, 20 BNB,
                          etc
                        </li>
                        <li>Off or ON Antifud</li>
                        <li>Fill your Socials</li>
                        <li>Set launch date</li>
                        <li>Choose your token tag e.g meme, AI</li>
                        <li>Schedule launch</li>
                        <li>Launch the token</li>
                      </ul>
                      <p className="font-semibold mx-auto text-center">
                        Your token page is live!.
                      </p>
                    </div>
                  )}
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
