"use client";

interface CreateButtonProps {
  disabled: boolean;
  isLoading: boolean;
  handleSubmit: () => void;
}

export default function CreateButton({
  disabled,
  isLoading,
  handleSubmit,
}: CreateButtonProps) {
  return (
    <div className="flex w-full justify-end gap-2">
      <button
        disabled={disabled}
        onClick={handleSubmit}
        className={`px-4 py-3 rounded-md font-medium flex w-full items-center justify-center gap-2 ${
          disabled
            ? "bg-[#1b1b1bb5] text-gray-400 cursor-not-allowed"
            : "bg-[#00C3FE] text-white hover:opacity-90 cursor-pointer"
        }`}
      >
        {isLoading ? (
          <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
        ) : (
          "Create"
        )}
      </button>
    </div>
  );
}
