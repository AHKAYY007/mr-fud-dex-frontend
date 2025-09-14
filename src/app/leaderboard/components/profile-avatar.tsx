import Image from "next/image"

interface ProfileAvatarProps{
    imageUrl: string;
    username: string;
    subtitle: string;
    index: number;
}

export default function ProfileAvatar({ imageUrl, username, subtitle, index }: ProfileAvatarProps) {
      const formattedIndex = String(index + 1).padStart(3, "0");
    
    return (
      <div className="flex items-center space-x-3  w-60">
        <div className="text-xl font-normal text-[#87DDFF] w-10 text-center geometric">
          {formattedIndex}
        </div>
        <div className="relative w-10 h-10 bg-white rounded-full">
          <Image
            src={imageUrl || "/Image holder.png"}
            alt={`${username} avatar`}
            layout="fill"
            className="rounded-full object-cover"
            priority
          />
        </div>
        <div>
          <div className="font-bold text-sm text-white">{username}</div>
          <div className="text-xs text-white/60">{subtitle}</div>
        </div>
      </div>
    );
}