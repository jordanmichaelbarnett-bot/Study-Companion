import ai from "@/lib/gemini";
import { buildAssignmentContext } from "./context-builder";
import { formatRubric } from "./rubric-formatter";
import { createClient } from "@/lib/supabase/server";

const VALIDATE_STEP_PROMPT = `You are reviewing a student's work for one step of a civil engineering assignment. Provide constructive, specific feedback.

Your review should include:
1. **What's good**: Acknowledge correct approaches and strong points
2. **What needs work**: Identify errors, gaps, or areas for improvement — be specific
3. **Suggestions**: Concrete next steps the student should take to improve
4. **Score**: A score out of 10 for this step's quality

IMPORTANT:
- Reference specific course material and rubric criteria when relevant
- Be encouraging but honest — don't inflate scores for weak work
- Flag calculation errors, missing units, or incorrect methodology specifically
- If the work is largely correct, focus on how to elevate it from good to excellent

Format your response as JSON:
{
  "feedback": "Your detailed feedback here (use markdown for formatting)",
  "score": 7.5,
  "strengths": ["specific strength 1", "specific strength 2"],
  "improvements": ["specific improvement 1", "specific improvement 2"]
}`;

interface ValidationResult {
  feedback: string;
  score: number;
  strengths: string[];
  improvements: string[];
}

export async function validateStep(
  assignmentId: string,
  stepNumber: number,
  stepTitle: string,
  studentWork: string
): Promise<ValidationResult> {
  const { brief, unitContext } = await buildAssignmentContext(assignmentId);

  // Get rubric for additional context
  const supabase = await createClient();
  const { data: assignment } = await supabase
    .from("assignments")
    .select("rubric")
    .eq("id", assignmentId)
    .single();

  const rubricText = assignment?.rubric?.length
    ? formatRubric(assignment.rubric as Record<string, unknown>[])
    : "";

  const prompt = `${VALIDATE_STEP_PROMPT}

ASSIGNMENT BRIEF:
${brief}

${rubricText ? `${rubricText}\n\n` : ""}RELEVANT COURSE CONTENT:
${unitContext}

---

STEP ${stepNumber}: ${stepTitle}

STUDENT'S WORK:
${studentWork}`;

  const result = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      temperature: 0.4,
    },
  });

  const text = result.text?.trim() || "{}";

  try {
    const parsed = JSON.parse(text) as ValidationResult;
    return {
      feedback: parsed.feedback || "Unable to generate feedback.",
      score: typeof parsed.score === "number" ? Math.min(10, Math.max(0, parsed.score)) : 5,
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
    };
  } catch {
    return {
      feedback: text,
      score: 5,
      strengths: [],
      improvements: [],
    };
  }
}
