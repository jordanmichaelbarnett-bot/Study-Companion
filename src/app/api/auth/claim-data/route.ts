import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/auth/claim-data
 *
 * Claims all orphaned rows (user_id IS NULL) for the current user.
 * Called once after first login to migrate pre-auth data.
 */
export async function POST() {
  const userId = await requireUserId();
  const supabase = await createClient();

  // Use service role to bypass RLS for this migration
  // Since we don't have service role configured, we'll use a direct SQL approach
  // by temporarily using the server client which has the user's session

  const tables = [
    "units",
    "modules",
    "content",
    "assignments",
    "study_guides",
    "chat_sessions",
    "chat_messages",
    "assignment_progress",
    "unit_resources",
  ];

  let claimed = 0;
  for (const table of tables) {
    const { data } = await supabase
      .from(table)
      .update({ user_id: userId })
      .is("user_id", null)
      .select("id");

    claimed += data?.length ?? 0;
  }

  return NextResponse.json({ claimed });
}
