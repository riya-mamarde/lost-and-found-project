export function SkeletonFeed({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
      aria-label="Loading campus items"
      aria-busy="true"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card-soft overflow-hidden p-0">
          <div className="aspect-[4/3] w-full skeleton-shimmer" />
          <div className="p-4 space-y-3">
            <div className="h-5 w-3/4 rounded-lg skeleton-shimmer" />
            <div className="h-3.5 w-1/2 rounded-lg skeleton-shimmer" />
            <div className="pt-2 flex items-center gap-2 border-t border-slate-100">
              <div className="h-9 flex-1 rounded-xl skeleton-shimmer" />
              <div className="h-9 flex-1 rounded-xl skeleton-shimmer" />
              <div className="h-9 flex-1 rounded-xl skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
