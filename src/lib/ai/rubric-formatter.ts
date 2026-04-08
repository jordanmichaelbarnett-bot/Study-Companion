/**
 * Format an assignment's rubric JSONB into a prompt-friendly text block.
 * Handles various rubric formats found in assignment briefs.
 */
export function formatRubric(rubric: Record<string, unknown>[]): string {
  if (!rubric?.length) return "";

  const lines: string[] = ["MARKING RUBRIC:"];

  for (const item of rubric) {
    // Handle structured rubric items
    const criterion = item.criterion || item.name || item.title || item.category || "";
    const weight = item.weight || item.marks || item.percentage || item.points || "";
    const description = item.description || item.details || item.expectation || "";
    const levels = item.levels || item.grades || item.scale;

    if (criterion) {
      const weightStr = weight ? ` (${weight}${typeof weight === "number" ? "%" : ""})` : "";
      lines.push(`\n- **${criterion}**${weightStr}`);

      if (description) {
        lines.push(`  ${description}`);
      }

      // If rubric has grading levels (HD, D, C, P, F)
      if (Array.isArray(levels)) {
        for (const level of levels) {
          const grade = level.grade || level.level || level.name || "";
          const desc = level.description || level.criteria || "";
          if (grade && desc) {
            lines.push(`  - ${grade}: ${desc}`);
          }
        }
      }
    } else {
      // Fallback: treat as key-value pairs
      const entries = Object.entries(item).filter(([k]) => k !== "id");
      if (entries.length) {
        lines.push(`\n- ${entries.map(([k, v]) => `${k}: ${v}`).join(", ")}`);
      }
    }
  }

  return lines.join("\n");
}
