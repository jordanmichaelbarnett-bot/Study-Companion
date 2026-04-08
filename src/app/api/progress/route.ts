import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { progressGetSchema, progressPostSchema } from "@/lib/validators";

// GET: Fetch progress for an assignment
export async function GET(request: NextRequest) {
  const assignmentIdRaw = request.nextUrl.searchParams.get("assignmentId");
  const result = progressGetSchema.safeParse({ assignmentId: assignmentIdRaw });

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid assignmentId" },
      { status: 400 }
    );
  }

  const { assignmentId } = result.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assignment_progress")
    .select("*")
    .eq("assignment_id", assignmentId)
    .order("step_number");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data ?? []);
}

// POST: Initialize or update progress for a step
export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = progressPostSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { assignmentId, stepNumber, status, notes } = result.data;

  const userId = await requireUserId();
  const supabase = await createClient();

  const updates: Record<string, unknown> = {
    assignment_id: assignmentId,
    step_number: stepNumber,
    status,
  };

  if (notes !== undefined) updates.notes = notes;
  if (status === "in_progress") updates.started_at = new Date().toISOString();
  if (status === "completed") updates.completed_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("assignment_progress")
    .upsert(updates, {
      onConflict: "assignment_id,step_number",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
