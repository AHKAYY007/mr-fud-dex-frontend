import WalletAuthGuard from "@/auth/wallet-auth";
import { ErrorBoundary } from "@/components/feedback/ErrorBoundary";
import NetworkStatusToast from "@/components/feedback/NetworkStatusToast";
import Web3NetworkWatcher from "@/components/feedback/Web3NetworkWatcher";
import Header from "@/components/layout/header";
import LaunchpadInfoButton from "@/components/ui/LaunchpadInfoButton";
import { RouteLoaderProvider } from "@/components/ui/RouteLoaderContext";
import SmartRouteLoader from "@/components/ui/SmartRouteLoader";
import ContextProvider from "@/context/AppKitProvider";
import { CampaignProvider } from "@/context/campaignsContext";
import { TokensProvider } from "@/context/TokensContext";
import { TokenUpdateProvider } from "@/context/TokenUpdateContext";
import { UserProvider } from "@/context/userContext";
import OcicatTradesFetcher from "@/features/token/components/ocicatTradesFetcher";
import { env } from "@/lib/env";
import logo2 from "@/public/mrfud logo2.png";
import { BNBPriceProvider } from "@/web3/hooks/BNBPriceContext";
import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MrFud.fun",
  description:
    "Launch and invest in tokens with MrFUD.fun—your fast, simple crypto launchpad.",
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/favicon-128x128.png", sizes: "128x128", type: "image/png" },
      {
        url: "/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "Mrfud",
    description:
      "Launch and invest in tokens with MrFUD.fun—your fast, simple crypto launchpad.",
    url: env.NEXT_PUBLIC_URL,
    siteName: "Mrfud-dotfun",
    images: [
      {
        url: logo2.src,
        width: 800,
        height: 600,
        alt: "mrfud",
      },
    ],
    locale: "en_US",
    type: "website",
  },
};

// Suppress console.log in production at module level (before component render)
if (process.env.NODE_ENV === "production") {
  // eslint-disable-next-line no-console
  console.log = () => {};
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geist.variable}`}
      suppressHydrationWarning
    >
      <body
        className={`antialiased overflow-x-hidden screen-minus-5rem flex-col flex w-full h-full items-start justify-start bg-[#0077D3]`}
      >
        <ErrorBoundary>
          <ContextProvider>
            <TokenUpdateProvider>
              <NetworkStatusToast />
              <Web3NetworkWatcher />
              <Toaster
                position="top-right"
                reverseOrder={false}
                toastOptions={{
                  style: {
                    background: "#f0faff",
                    color: "#004e7c",
                    border: "1px solid #a0d8ef",
                  },
                  success: {
                    iconTheme: {
                      primary: "#00bfff",
                      secondary: "#e6f7ff",
                    },
                  },
                  error: {
                    iconTheme: {
                      primary: "#ff6b6b", // soft red
                      secondary: "#fff0f0", // light red background
                    },
                  },
                }}
              />
              <SmartRouteLoader />

              <Header />
              <OcicatTradesFetcher />
              <WalletAuthGuard />
              <UserProvider>
                <TokensProvider>
                  <CampaignProvider>
                    <RouteLoaderProvider>
                      <BNBPriceProvider>{children}</BNBPriceProvider>
                    </RouteLoaderProvider>
                  </CampaignProvider>
                  <LaunchpadInfoButton />
                </TokensProvider>
              </UserProvider>
            </TokenUpdateProvider>
          </ContextProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
