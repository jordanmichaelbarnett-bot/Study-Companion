import { Suspense } from "react";
import { Header } from "@/components/layout/header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { UnitDetailTabs } from "@/components/units/unit-detail-tabs";

export default async function UnitPage({
  params,
}: {
  params: Promise<{ unitId: string }>;
}) {
  const { unitId } = await params;

  return (
    <Suspense fallback={<UnitDetailSkeleton />}>
      <UnitDetailContent unitId={unitId} />
    </Suspense>
  );
}

async function UnitDetailContent({ unitId }: { unitId: string }) {
  const supabase = await createClient();

  const { data: unit } = await supabase
    .from("units")
    .select("*")
    .eq("id", unitId)
    .single();

  if (!unit) notFound();

  const [{ data: modules }, { data: assignments }, { data: resources }] =
    await Promise.all([
      supabase
        .from("modules")
        .select("*, content(id, title, source_type)")
        .eq("unit_id", unitId)
        .order("position"),
      supabase
        .from("assignments")
        .select("*")
        .eq("unit_id", unitId)
        .order("due_date"),
      supabase
        .from("unit_resources")
        .select("*")
        .eq("unit_id", unitId)
        .order("created_at", { ascending: false }),
    ]);

  return (
    <>
      <Header title={unit.name} />
      <div className="flex-1 overflow-auto p-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-5 flex items-center gap-2 animate-fade-in">
            <Badge
              variant="outline"
              className="rounded-lg border-warm-300 bg-warm-50 text-[11px] font-semibold text-warm-700"
            >
              {unit.code}
            </Badge>
            <Badge variant="secondary" className="rounded-lg text-[11px]">
              {unit.term}
            </Badge>
          </div>

          <UnitDetailTabs
            unitId={unitId}
            initialModules={modules || []}
            initialAssignments={assignments || []}
            initialResources={resources || []}
          />
        </div>
      </div>
    </>
  );
}

function UnitDetailSkeleton() {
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
