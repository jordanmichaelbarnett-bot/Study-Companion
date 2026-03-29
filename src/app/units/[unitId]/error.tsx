"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function UnitError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unit error:", error);
  }, [error]);

  return (
    <>
      <div className="flex h-16 items-center border-b px-8">
        <h1 className="text-[17px] font-semibold tracking-tight">Unit</h1>
      </div>
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="mx-auto max-w-md text-center animate-fade-in-up">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10">
            <AlertTriangle className="h-7 w-7 text-destructive" />
          </div>
          <h2 className="text-[17px] font-semibold tracking-tight">
            Failed to load unit
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
            There was a problem loading this unit. The unit may have been
            removed, or there could be a connection issue.
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-[11px] text-muted-foreground/60">
              Error ID: {error.digest}
            </p>
          )}
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              onClick={reset}
              className="gap-2 rounded-xl shadow-sm transition-all duration-200 hover:shadow-md"
            >
              <RefreshCw className="h-4 w-4" />
              Try Again
            </Button>
            <Button
              variant="outline"
              render={<Link href="/dashboard" />}
              className="gap-2 rounded-xl"
            >
              <ArrowLeft className="h-4 w-4" />
              All Units
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
