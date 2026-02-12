export default function TokensSkeleton() {
  return (
    <div className="grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array(6)
        .fill(null)
        .map((_, i) => (
          <div
            key={i}
            className="animate-pulse rounded-[15px] bg-gradient-to-br from-[#d6ecf9] to-[#cbe4f5] py-3 pl-3 pr-6 shadow-md w-full flex flex-col justify-between gap-3 h-fit"
          >
            {/* Header */}
            <div className="flex w-full gap-3 items-center justify-start">
              {/* Image Placeholder */}
              <div className="flex aspect-square w-full max-w-1/2 rounded-[10px] bg-[#b3d9f2] relative overflow-hidden" />

              {/* Text Block */}
              <div className="flex flex-col w-full items-start justify-start gap-2">
                {/* Ticker + Time */}
                <div className="flex w-full justify-between items-center">
                  <div className="h-4 w-[80px] bg-[#a0cde8] rounded" />
                  <div className="h-3 w-[60px] bg-[#b3d9f2] rounded" />
                </div>

                {/* Name */}
                <div className="h-4 w-2/3 bg-[#a0cde8] rounded" />

                {/* CA */}
                <div className="h-3 w-full bg-[#b3d9f2] rounded" />

                {/* Market Cap */}
                <div className="h-3 w-2/3 bg-[#a0cde8] rounded" />

                {/* Created By */}
                <div className="h-3 w-2/3 bg-[#b3d9f2] rounded" />
              </div>
            </div>

            {/* Rating Bar */}
            <div className="h-3.5 w-full bg-[#a0cde8] rounded-full" />
          </div>
        ))}
    </div>
  );
}
