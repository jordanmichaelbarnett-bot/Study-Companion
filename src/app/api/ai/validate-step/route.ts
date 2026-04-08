import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { validateStep } from "@/lib/ai/validate-step";
import { recordUsage } from "@/lib/ai/token-usage-tracker";
import { z } from "zod";

const schema = z.object({
  assignmentId: z.uuid(),
  stepNumber: z.number().int().min(0),
  stepTitle: z.string().min(1),
  content: z.string().min(1, "Please provide your work before submitting for review"),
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

  const { assignmentId, stepNumber, stepTitle, content } = result.data;
  const userId = await requireUserId();

  try {
    const validation = await validateStep(assignmentId, stepNumber, stepTitle, content);
    recordUsage(3000);

    // Save the submission
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("step_submissions")
      .insert({
        assignment_id: assignmentId,
        step_number: stepNumber,
        content,
        feedback: validation.feedback,
        score: validation.score,
        status: "reviewed",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ...data,
      strengths: validation.strengths,
      improvements: validation.improvements,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Validation failed" },
      { status: 500 }
    );
  }
}
