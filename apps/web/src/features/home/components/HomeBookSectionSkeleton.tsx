type HomeBookSectionSkeletonProps = {
  layout: "row" | "card";
};

export default function HomeBookSectionSkeleton({
  layout,
}: HomeBookSectionSkeletonProps) {
  if (layout === "card") {
    return (
      <div className="grid w-full min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={`card-skeleton-${index}`}
            className={`border-border-skeleton bg-bg-elevated overflow-hidden rounded-xl border sm:h-100 ${
              index === 1 ? "hidden sm:block" : ""
            } ${index === 2 ? "hidden lg:block" : ""}`}
          >
            <div className="flex h-full flex-row gap-3 p-3 sm:block sm:p-0">
              <div className="bg-bg-surface-subtitle h-28 w-19 shrink-0 animate-pulse rounded-md sm:h-3/5 sm:w-full sm:rounded-none" />
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:block sm:space-y-2 sm:p-3">
                <div className="space-y-1.5">
                  <div className="bg-bg-surface-subtitle h-4 w-5/6 animate-pulse rounded" />
                  <div className="bg-bg-surface-subtitle h-3.5 w-1/2 animate-pulse rounded sm:h-4" />
                </div>
                <div className="bg-bg-surface-subtitle h-7 w-2/3 animate-pulse rounded-md sm:mt-2 sm:h-8 sm:w-full" />
                <div className="bg-bg-surface-subtitle h-2 w-full animate-pulse rounded-full sm:hidden" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid w-full min-w-0 gap-2 md:grid-cols-2">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={`row-skeleton-${index}`}
          className="border-border-skeleton bg-bg-elevated flex items-center gap-4 rounded-md border px-2 py-3"
        >
          <div className="bg-bg-surface-subtitle h-16 w-12 animate-pulse rounded-md" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="bg-bg-surface-subtitle h-4 w-4/5 animate-pulse rounded" />
            <div className="bg-bg-surface-subtitle h-4 w-2/5 animate-pulse rounded" />
          </div>
          <div className="bg-bg-surface-subtitle h-7 w-16 animate-pulse rounded-md" />
        </div>
      ))}
    </div>
  );
}
