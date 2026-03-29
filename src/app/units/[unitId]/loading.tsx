import { Skeleton } from "@/components/ui/skeleton";

export default function UnitLoading() {
  return (
    <>
      {/* Header skeleton */}
      <div className="flex h-16 items-center border-b px-8">
        <Skeleton className="h-5 w-52" />
      </div>

      {/* Content skeleton */}
      <div className="flex-1 overflow-auto p-8">
        <div className="mx-auto max-w-3xl">
          {/* Badges */}
          <div className="mb-5 flex items-center gap-2">
            <Skeleton className="h-5 w-24 rounded-lg" />
            <Skeleton className="h-5 w-20 rounded-lg" />
          </div>

          {/* Tab bar */}
          <div className="mb-6 flex gap-4 border-b pb-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>

          {/* Module list */}
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10"
              >
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-3/5" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-4 w-2/5" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
