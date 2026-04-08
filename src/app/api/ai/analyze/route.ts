import { NextRequest, NextResponse } from "next/server";
import { analyzeAssignment } from "@/lib/ai/analyze-assignment";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { recordUsage } from "@/lib/ai/token-usage-tracker";
import { analyzeAssignmentSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = analyzeAssignmentSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { assignmentId } = result.data;

  const analysis = await analyzeAssignment(assignmentId);

  // Track usage (estimate ~2000 tokens for the response)
  recordUsage(2000);

  // Save the study guide
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_guides")
    .upsert(
      {
        assignment_id: assignmentId,
        summary: analysis.summary,
        key_topics: analysis.key_topics,
        approach_steps: analysis.approach_steps,
        callouts: analysis.callouts,
        professor_preferences: analysis.professor_preferences,
      },
      { onConflict: "assignment_id" }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
