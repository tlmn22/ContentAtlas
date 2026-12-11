/** Loading placeholders shaped like the real pages, so navigation never shows a blank screen. */

export function GridSkeleton() {
  return (
    <div className="mt-8">
      <div className="shimmer h-8 w-56 rounded-md" />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i}>
            <div className="shimmer aspect-[2/3] rounded-xl" />
            <div className="shimmer mt-2 h-4 w-4/5 rounded" />
            <div className="shimmer mt-1.5 h-3 w-1/2 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="pt-8">
      <div className="flex flex-col gap-8 md:flex-row">
        <div className="shimmer mx-auto aspect-[2/3] w-48 shrink-0 rounded-xl md:mx-0 md:w-56" />
        <div className="flex-1 space-y-3">
          <div className="shimmer h-9 w-2/3 rounded-md" />
          <div className="shimmer h-5 w-1/3 rounded" />
          <div className="shimmer h-5 w-1/2 rounded" />
          <div className="shimmer mt-6 h-4 w-full max-w-2xl rounded" />
          <div className="shimmer h-4 w-5/6 max-w-2xl rounded" />
        </div>
      </div>
      <div className="shimmer mt-10 aspect-video w-full rounded-xl" />
    </div>
  );
}
