import type { Metadata } from "next";
import Footer from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "Leaderboard | MrFud.fun",
  description: "Mrfud.fun Creators, Tokens, and Referrals Leaderboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <main className="px-4 flex mt-8 flex-col justify-start items-start w-full sm:px-8 md:px-16 min-h-screen">
        {children}
      </main>
      <Footer />
    </>
  );
}
