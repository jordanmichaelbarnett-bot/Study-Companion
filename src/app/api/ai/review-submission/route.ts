import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { reviewSubmission } from "@/lib/ai/review-submission";
import { recordUsage } from "@/lib/ai/token-usage-tracker";
import { z } from "zod";

const schema = z.object({
  assignmentId: z.uuid(),
  content: z.string().min(1, "Submission content is required"),
});

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = schema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { assignmentId, content } = result.data;
  const userId = await requireUserId();

  try {
    const review = await reviewSubmission(assignmentId, content);
    recordUsage(4000);

    // Save or update the submission
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("submissions")
      .upsert(
        {
          assignment_id: assignmentId,
          content,
          review_summary: review.review_summary,
          rubric_scores: review.rubric_scores,
          overall_score: review.overall_score,
          status: "reviewed",
        },
        { onConflict: "assignment_id" }
      )
      .select()
      .single();

    if (error) {
      // If upsert fails due to no unique constraint, try insert
      const { data: insertData, error: insertError } = await supabase
        .from("submissions")
        .insert({
          assignment_id: assignmentId,
          content,
          review_summary: review.review_summary,
          rubric_scores: review.rubric_scores,
          overall_score: review.overall_score,
          status: "reviewed",
        })
        .select()
        .single();

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }

      return NextResponse.json({
        ...insertData,
        strengths: review.strengths,
        improvements: review.improvements,
        ready_to_submit: review.ready_to_submit,
      });
    }

    return NextResponse.json({
      ...data,
      strengths: review.strengths,
      improvements: review.improvements,
      ready_to_submit: review.ready_to_submit,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Review failed" },
      { status: 500 }
    );
  }
}
