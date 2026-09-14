import type { Metadata } from "next/dist/lib/metadata/types/metadata-interface";
import Footer from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "Airdrop | MrFud.fun",
  description:
    "View Exciting Incentives and Rewards for traders, creators and active participators",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <main className="px-4 mt-8 flex flex-col justify-center items-center w-full sm:px-8 md:px-16">
        {children}
      </main>
      <Footer />
    </>
  );
}
