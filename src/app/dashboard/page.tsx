import { Suspense } from "react";
import { Header } from "@/components/layout/header";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, FileText, Plus, ArrowRight } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default function DashboardPage() {
  return (
    <>
      <Header title="Dashboard" description="Manage your course units and assignments" />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </>
  );
}

async function DashboardContent() {
  const supabase = await createClient();
  const { data: units } = await supabase
    .from("units")
    .select("*, assignments(id, title, due_date)")
    .order("created_at", { ascending: false });

  return (
    <div className="flex-1 overflow-auto p-8">
      <div className="mx-auto max-w-5xl">
        {/* Welcome section */}
        <div
          className="mb-8 animate-fade-in-up"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Your Units
              </h2>
              <p className="mt-1 text-[14px] text-muted-foreground">
                {units?.length
                  ? `${units.length} unit${units.length > 1 ? "s" : ""} loaded`
                  : "Get started by adding your first unit"}
              </p>
            </div>
            <Button
              render={<Link href="/dashboard/new-unit" />}
              className="gap-2 rounded-xl shadow-sm transition-all duration-200 hover:shadow-md"
            >
              <Plus className="h-4 w-4" />
              Add Unit
            </Button>
          </div>
        </div>

        {!units || units.length === 0 ? (
          /* Empty state */
          <div
            className="animate-fade-in-up"
            style={{ animationDelay: "100ms" }}
          >
            <Card className="overflow-hidden border-dashed">
              <CardContent className="flex flex-col items-center py-16">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/8">
                  <BookOpen className="h-7 w-7 text-primary/70" />
                </div>
                <p className="text-[16px] font-medium">No units yet</p>
                <p className="mt-1 max-w-[300px] text-center text-[13px] text-muted-foreground">
                  Add your first course unit to start ingesting content and
                  getting AI-powered study guidance.
                </p>
                <Button
                  render={<Link href="/dashboard/new-unit" />}
                  className="mt-6 gap-2 rounded-xl"
                >
                  <Plus className="h-4 w-4" />
                  Add Unit
                </Button>
              </CardContent>
            </Card>
          </div>
        ) : (
          /* Unit cards */
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {units.map((unit, i) => (
              <Link
                key={unit.id}
                href={`/units/${unit.id}`}
                className="group animate-fade-in-up"
                style={{ animationDelay: `${(i + 1) * 80}ms` }}
              >
                <Card className="h-full transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-warm-500/5">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className="rounded-lg border-warm-300 bg-warm-50 text-[11px] font-semibold text-warm-700"
                      >
                        {unit.code}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="rounded-lg text-[11px]"
                      >
                        {unit.term}
                      </Badge>
                    </div>
                    <h3 className="mt-3 text-[15px] font-semibold leading-snug tracking-tight">
                      {unit.name}
                    </h3>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                        <FileText className="h-3.5 w-3.5" />
                        {unit.assignments?.length || 0} assignment
                        {(unit.assignments?.length || 0) !== 1 ? "s" : ""}
                      </span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground/40 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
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
              <div className="px-4">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-20 rounded-lg" />
                  <Skeleton className="h-5 w-16 rounded-lg" />
                </div>
                <Skeleton className="mt-3 h-5 w-4/5" />
              </div>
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
  );
}
