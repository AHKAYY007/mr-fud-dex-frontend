import { fetchAllTokens } from "@/lib/api";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getBNBPrice } from "@/web3/functions/getBNBPrice";
import { fetchTokenPriceInUSD } from "@/web3/functions/fetchTokenPriceUSD";
import { checkHasGraduated } from "@/web3/utils/checkHasGraduated";

interface PageProps {
  params: Promise<{ id: string }>;
}

interface Token {
  _id: string;
  name: string;
  ticker: string;
  description: string;
  image: string;
  currentPrice: number;
  contractAddress: string;
  curveAddress?: string;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const tokens = await fetchAllTokens();
  const param = await params;
  const token = tokens.find((t: Token) => t.contractAddress === param.id);

  if (!token) {
    return {
      title: "Token not found",
      description: "No token data available.",
    };
  }

  // Check graduation status on the server
  const graduated = await checkHasGraduated(token.contractAddress);

  let resolvedPrice = 0;

  const bnbPrice = await getBNBPrice();
  const nextPrice = await fetchTokenPriceInUSD(
    // eslint-disable-next-line no-restricted-syntax
    token.curveAddress as `0x${string}`,
    bnbPrice,
  );
  resolvedPrice =
    Number(nextPrice) > 0 ? Number(nextPrice) : token.currentPrice;

  const formattedName = token.name
    .split(" ")
    .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  // Build metadata differently depending on graduation
  const titleBase = `${formattedName} (${token.ticker.toUpperCase()})`;
  const title = !graduated
    ? titleBase
    : `${titleBase} | $${resolvedPrice.toFixed(2)}`;

  const description = graduated
    ? `Live stats and trading info for ${formattedName}.`
    : `Live stats and trading info for ${formattedName}. Current price: $${resolvedPrice.toFixed(
        2,
      )}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description: `Track ${formattedName} token performance, price, and community insights.`,
      images: [
        {
          url: token.image,
          width: 800,
          height: 600,
          alt: `${formattedName} logo`,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: graduated
        ? `Explore ${formattedName} token stats.`
        : `Explore ${formattedName} token stats and price.`,
      images: [token.image],
    },
  };
}

export default function TokenLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
