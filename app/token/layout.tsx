import type { Metadata } from "next";
import catbg from "@/public/ocicat.png";

export const metadata: Metadata = {
  title: "Ocicat coin",
  description: "Dreamers Club",
  openGraph: {
    title: "Ocicat coin",
    description:
      "Ocicat is a unique deflationary token that powers the DREAMERS CLUB through the instrumentality of the DAO governance. Ocicat has created the platform that empowers systems through the DAO, NFT and MrFUD bonding curve token launches",
    url: "https://www.ocicat.club",
    siteName: "Ocicat coin",
    images: [
      {
        url: catbg.src,
        width: 800,
        height: 600,
        alt: "Ocicat image Alt",
      },
    ],
    locale: "en_US",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <main className="flex pt-4 flex-col justify-start items-start w-full min-h-screen">
        {children}
      </main>
    </>
  );
}
