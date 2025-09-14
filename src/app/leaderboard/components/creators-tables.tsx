"use client";

import CreatorRow from "./creator-row";

export const creators = [
  {
    image: "/profiles/profile 1.png",
    username: "CryptoCat",
    referralCount: 20,
    earnedPercent: "0$",
    joinedAt: "2025-07-24T14:23:40.944Z",
    walletAddress: "0xA1b2C3d4E5f678901234567890abcdef12345678",
  },
  {
    image: "/profiles/profile 2.png",
    username: "JuiceLord",
    referralCount: 12,
    earnedPercent: "0$",
    joinedAt: "2025-07-20T09:15:10.123Z",
    walletAddress: "0xB2c3D4e5F678901234567890abcdef1234567890",
  },
  {
    image: "/profiles/profile 3.png",
    username: "BondingBae",
    referralCount: 8,
    earnedPercent: "0$",
    joinedAt: "2025-07-18T17:45:00.000Z",
    walletAddress: "0xC3d4E5f678901234567890abcdef1234567890A1",
  },
  {
    image: "/profiles/profile 4.png",
    username: "CurveKing",
    referralCount: 5,
    earnedPercent: "0%",
    joinedAt: "2025-07-10T11:30:25.789Z",
    walletAddress: "0xD4e5F678901234567890abcdef1234567890A1b2",
  },
];


const CreatorsTable = () => {
  return (
    <div className="w-full overflow-x-auto max-h-[calc(100vh-6rem)] box-bg rounded-xl p-4">
      <div className=" w-full min-w-[700px]">
        {/* Header */}
        <div className="grid w-full grid-cols-3 text-[#87DDFF] text-base font-medium pb-3 border-b border-[#38B9FF]">
          <div>Profile</div>
          <div>Referral Count</div>
          <div>Amounts Earned</div>
        </div>

        {/* Rows */}
        {creators.map((creator, i) => (
          <CreatorRow creator={creator} index={i} key={i} />
        ))}
      </div>
    </div>
  );
};

export default CreatorsTable;
