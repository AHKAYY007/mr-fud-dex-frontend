import Image from "next/image";

type LabelValuePairProps = {
  label: string;
  value: string;
};

export const LabelValuePair = ({ label, value }: LabelValuePairProps) => {
  return (
    <div className="flex flex-col items-start sm:p-2 p-1">
      <span className="text-xs text-[#87DDFF] font-normal">
        {label === "chain" ? "Chain" : label}
      </span>
      <span className="text-sm flex gap-1 text-white font-bold">
        {label === "chain" && (
          <Image
            src="/Crypto tags.svg"
            height={12}
            width={12}
            alt="Chain icon"
          />
        )}
        {value}
      </span>
    </div>
  );
};
