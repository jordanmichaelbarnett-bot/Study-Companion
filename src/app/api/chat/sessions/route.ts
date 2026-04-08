import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { z } from "zod";

// GET: List chat sessions (optionally filtered by unitId)
export async function GET(request: NextRequest) {
  await requireUserId();
  const supabase = await createClient();

  const unitId = request.nextUrl.searchParams.get("unitId");

  let query = supabase
    .from("chat_sessions")
    .select("*, chat_messages(count)")
    .order("updated_at", { ascending: false });

  if (unitId) {
    query = query.eq("unit_id", unitId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data ?? []);
}

const updateSchema = z.object({
  sessionId: z.uuid(),
  title: z.string().min(1).optional(),
});

// PATCH: Rename a session
export async function PATCH(request: NextRequest) {
  await requireUserId();
  const body = await request.json();
  const result = updateSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { sessionId, title } = result.data;
  const supabase = await createClient();

  const updates: Record<string, string> = {};
  if (title) updates.title = title;

  const { data, error } = await supabase
    .from("chat_sessions")
    .update(updates)
    .eq("id", sessionId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

const deleteSchema = z.object({
  sessionId: z.uuid(),
});

// DELETE: Delete a session and its messages
export async function DELETE(request: NextRequest) {
  await requireUserId();
  const body = await request.json();
  const result = deleteSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { sessionId } = result.data;
  const supabase = await createClient();

  const { error } = await supabase
    .from("chat_sessions")
    .delete()
    .eq("id", sessionId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
