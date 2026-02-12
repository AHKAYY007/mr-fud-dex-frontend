import type { Metadata } from "next";
import Footer from "@/components/footer";
import { TokenFormProvider } from "./context/TokenFormContext";
import { ImageProvider } from "./context/ImageContext";
import { CampaignFormProvider } from "./context/campaignFormContext";
import { BannerImageProvider } from "./context/BannerImageContext";



export const metadata: Metadata = {
  title: "Create new Coin | MrFud.fun",
  description:
    "Launch your crypto project in minutes with our intuitive token creation tool. Customize token details, set rules, and bring your idea to life—no coding required. Start building on the blockchain today",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
 return (
   <>
     <main className="px-4 mt-8 flex flex-col justify-start items-start w-full sm:px-8 md:px-16">
       <TokenFormProvider>
         <CampaignFormProvider>
           <BannerImageProvider>
             <ImageProvider>{children}
             </ImageProvider>
           </BannerImageProvider>
         </CampaignFormProvider>
       </TokenFormProvider>
     </main>
     <Footer />
   </>
 );

}
