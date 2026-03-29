import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <>
      {/* Header skeleton */}
      <div className="flex h-16 items-center border-b px-8">
        <div>
          <Skeleton className="h-5 w-28" />
          <Skeleton className="mt-1.5 h-3.5 w-64" />
        </div>
      </div>

      {/* Content skeleton */}
      <div className="flex-1 overflow-auto p-8">
        <div className="mx-auto max-w-5xl">
          {/* Title row */}
          <div className="mb-8 flex items-center justify-between">
            <div>
              <Skeleton className="h-7 w-32" />
              <Skeleton className="mt-2 h-4 w-40" />
            </div>
            <Skeleton className="h-9 w-28 rounded-xl" />
          </div>

          {/* Card grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col gap-4 rounded-xl bg-card py-4 ring-1 ring-foreground/10"
              >
                {/* Card header */}
                <div className="px-4">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-5 w-20 rounded-lg" />
                    <Skeleton className="h-5 w-16 rounded-lg" />
                  </div>
                  <Skeleton className="mt-3 h-5 w-4/5" />
                </div>
                {/* Card content */}
                <div className="px-4">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-4" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
