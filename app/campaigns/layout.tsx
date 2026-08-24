import type { Metadata } from "next";
import Footer from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "MrFud.fun | Campaigns",

  description:
    "live token campaigns, track performance, and join early-stage crypto projects with real-time insights and creator rewards.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <main className="px-4 mt-8 flex flex-col justify-start items-start w-full sm:px-8 md:px-16">
        {children}
      </main>
      <Footer />
    </>
  );
}
