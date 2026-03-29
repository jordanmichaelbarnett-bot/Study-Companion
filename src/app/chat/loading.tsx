import { Skeleton } from "@/components/ui/skeleton";

export default function ChatLoading() {
  return (
    <>
      {/* Header skeleton */}
      <div className="flex h-16 items-center border-b px-8">
        <div>
          <Skeleton className="h-5 w-16" />
          <Skeleton className="mt-1.5 h-3.5 w-44" />
        </div>
      </div>

      {/* Chat skeleton */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-6 overflow-auto p-8">
          {/* Assistant message */}
          <div className="flex gap-3">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-72" />
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-4 w-40" />
            </div>
          </div>

          {/* User message */}
          <div className="flex justify-end">
            <div className="space-y-2">
              <Skeleton className="ml-auto h-4 w-48" />
              <Skeleton className="ml-auto h-4 w-32" />
            </div>
          </div>

          {/* Assistant message */}
          <div className="flex gap-3">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-4 w-80" />
            </div>
          </div>
        </div>

        {/* Input area skeleton */}
        <div className="border-t p-4">
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
    </>
  );
}
