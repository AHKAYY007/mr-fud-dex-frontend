import SmartLink from "@/components/ui/SmartLink";
import Avatar from "./avatar-circle";

export default function UserProfileAvatar() {
  return (
    <SmartLink
      href="/profile"
      className="inline-flex relative cursor-pointer -right-4"
    >
      <Avatar borderColor="#00C3FE" border src="/Image holder.png" />
    </SmartLink>
  );
}
