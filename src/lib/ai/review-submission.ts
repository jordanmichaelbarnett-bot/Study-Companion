import ai from "@/lib/gemini";
import { buildAssignmentContext } from "./context-builder";
import { formatRubric } from "./rubric-formatter";
import { createClient } from "@/lib/supabase/server";

const REVIEW_SUBMISSION_PROMPT = `You are a civil engineering professor doing a final review of a student's assignment submission before they hand it in. Provide a thorough, constructive review.

Your review should:
1. Evaluate the work against each rubric criterion (if rubric is provided)
2. Provide an overall summary of strengths and areas for improvement
3. Score each rubric criterion out of the maximum marks
4. Provide an overall estimated score

Be honest but encouraging. The goal is to help the student improve before final submission.

Format your response as JSON:
{
  "review_summary": "Overall review text (use markdown)",
  "rubric_scores": [
    { "criterion": "criterion name", "score": 8, "max": 10, "comment": "specific feedback" }
  ],
  "overall_score": 75,
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2"],
  "ready_to_submit": true
}`;

export interface ReviewResult {
  review_summary: string;
  rubric_scores: { criterion: string; score: number; max: number; comment: string }[];
  overall_score: number;
  strengths: string[];
  improvements: string[];
  ready_to_submit: boolean;
}

export async function reviewSubmission(
  assignmentId: string,
  submissionContent: string
): Promise<ReviewResult> {
  const { brief, unitContext } = await buildAssignmentContext(assignmentId);

  const supabase = await createClient();
  const { data: assignment } = await supabase
    .from("assignments")
    .select("rubric")
    .eq("id", assignmentId)
    .single();

  const rubricText = assignment?.rubric?.length
    ? formatRubric(assignment.rubric as Record<string, unknown>[])
    : "";

  const prompt = `${REVIEW_SUBMISSION_PROMPT}

ASSIGNMENT BRIEF:
${brief}

${rubricText ? `${rubricText}\n\n` : ""}RELEVANT COURSE CONTENT:
${unitContext}

---

STUDENT'S SUBMISSION:
${submissionContent}`;

  const result = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      temperature: 0.3,
    },
  });

  const text = result.text?.trim() || "{}";

  try {
    const parsed = JSON.parse(text) as ReviewResult;
    return {
      review_summary: parsed.review_summary || "Unable to generate review.",
      rubric_scores: Array.isArray(parsed.rubric_scores) ? parsed.rubric_scores : [],
      overall_score: typeof parsed.overall_score === "number" ? parsed.overall_score : 0,
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
      ready_to_submit: Boolean(parsed.ready_to_submit),
    };
  } catch {
    return {
      review_summary: text,
      rubric_scores: [],
      overall_score: 0,
      strengths: [],
      improvements: [],
      ready_to_submit: false,
    };
  }
}
