import ai from "@/lib/gemini";
import { ANALYZE_ASSIGNMENT_PROMPT } from "./prompts";
import { buildAssignmentContext } from "./context-builder";
import { getBudget, truncateToTokenBudget } from "./token-manager";

export async function analyzeAssignment(assignmentId: string) {
  const { brief, unitContext } = await buildAssignmentContext(assignmentId);
  const budget = getBudget();

  // Build the full prompt within budget
  const prompt = truncateToTokenBudget(
    `${ANALYZE_ASSIGNMENT_PROMPT}\n\n---\n\n# ASSIGNMENT BRIEF\n${brief}\n\n---\n\n# COURSE CONTENT\n${unitContext}`,
    budget.total
  );

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      temperature: 0.3,
    },
  });

  const text = response.text ?? "";

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Failed to parse analysis response");

  return JSON.parse(jsonMatch[0]);
}
