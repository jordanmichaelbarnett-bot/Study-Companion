import { Skeleton } from "@/components/ui/skeleton";

export default function RootLoading() {
  return (
    <>
      {/* Header skeleton */}
      <div className="flex h-16 items-center border-b px-8">
        <div>
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-1.5 h-3.5 w-48" />
        </div>
      </div>

      {/* Content skeleton */}
      <div className="flex-1 overflow-auto p-8">
        <div className="mx-auto max-w-5xl">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="mt-2 h-4 w-56" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl bg-card p-4 ring-1 ring-foreground/10"
              >
                <Skeleton className="h-4 w-16" />
                <Skeleton className="mt-3 h-5 w-3/4" />
                <Skeleton className="mt-4 h-4 w-24" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
