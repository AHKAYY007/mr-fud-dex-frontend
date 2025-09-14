
// import Link from "next/link";
// import TokenAvatar from "@/components/avaters/token-avatar";
// import UserAvatar from "@/components/avaters/user-avatar";
import {formatDaysAgo} from "@/lib/utils";
// import { formatWalletAddress } from "@/lib/utils";
// import { Token } from "@/context/TokensContext";
import ProfileAvatar from "./profile-avatar";

interface CreatorProps {
  image: string;
  username: string;
  referralCount: number;
  earnedPercent: string;
  joinedAt: string;
}
interface CreatorRowProps {
 creator: CreatorProps
    index: number;

}
const CreatorRow = ({ creator,  index,  }: CreatorRowProps) => {

  return (
    <div
      key={index}
      className="grid w-full min-w-fit grid-cols-3 py-4 border-t border-[#38B9FF] items-center cursor-pointer hover:bg-[#1d1d1d33] transition-class"
    >
      <ProfileAvatar
        index={index}
        imageUrl={creator.image}
        username={creator.username}
        subtitle={formatDaysAgo(creator.joinedAt)}
      />
      <span className=" w-20" > {creator.referralCount}</span>

      <span className=" w-20">{creator.earnedPercent}</span>
    </div>
  );
};

export default CreatorRow;
