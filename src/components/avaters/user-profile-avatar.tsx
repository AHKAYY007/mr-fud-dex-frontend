import SmartLink from "@/components/SmartLink";
import Avatar from "./avater-circle";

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