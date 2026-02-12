"use client";
import TokenAvatar from "./token-avatar";
import TokenPrice from "./tokenPrice";
import ReferButton from "./refer-button";
import { useState } from "react";
import ReferModal from "./modals/ReferModal";
import BlackBar from "./blackBar";

type TokenProps = {
  address: string;
  tokenName: string;
    tokenTicker: string;
  image: string;
  tokenCreatedDate?: string;
  tokenId?: string;
  tokenPrice: number;
  changePerDay?: number;
  referalCode?: string;
  rating?: number;
};
export default function Token({ address, tokenName, tokenTicker, image, tokenCreatedDate, tokenId, tokenPrice, changePerDay, referalCode, rating }: TokenProps) {
      const [showModal, setShowModal] = useState(false);
    
    return (
      <>
        <div className="flex w-full items-center gap-1 sm:gap-3 justify-between">
          <div className="w-full items-center gap-1 sm:gap-2  flex">
            <TokenAvatar
              tokenName={tokenName}
              tokenTicker={tokenTicker}
              image={image}
            />
            <div>
              <BlackBar />
            </div>

            <TokenPrice
              tokenAddress={address}
              tokenPrice={tokenPrice}
              changePerDay={changePerDay}
              rating={rating}
            />
          </div>
          {referalCode && (
            <span className="justify-self-end hidden max-sm:flex">
              <ReferButton setShowModal={setShowModal} />
            </span>
          )}
        </div>
        {showModal && (
          <ReferModal
            tokenCreatedDate={tokenCreatedDate || ""}
            tokenId={address || ""}
            tokenImage={image}
            tokenName={tokenName}
            tokenTicker={tokenTicker}
            gainPercent={changePerDay}
            onClose={() => setShowModal(false)}
            referalCode={referalCode || ""}
          />
        )}
      </>
    );
}