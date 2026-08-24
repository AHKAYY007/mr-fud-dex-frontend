"use client";
import { motion } from "framer-motion";
import Image from "next/image";

export default function Trafficator() {
  return (
    <div className="w-fit overflow-hidden flex items-center">
      <motion.div
        animate={{ x: ["0%", "-100%"] }}
        transition={{ repeat: Infinity, duration: 0.7, ease: "linear" }}
        className=" w-16 sm:w-20 h-20"
      >
        <Image
          layout="fill"
          objectFit="contain"
          objectPosition="center"
          src="/Trafigator.svg"
          alt="Trafficator"
          className="w-full h-full object-contain"
        />
      </motion.div>
    </div>
  );
}
