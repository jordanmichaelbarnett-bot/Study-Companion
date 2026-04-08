import { createClient } from "@/lib/supabase/server";
import {
  getBudget,
  selectContentWithinBudget,
  truncateToTokenBudget,
  estimateTokens,
} from "./token-manager";
import { formatRubric } from "./rubric-formatter";
import type { Content, Module, WebTextbookMetadata, TextbookTocEntry } from "@/types/database";

interface BuildContextOptions {
  /** If provided, content from this assignment's module gets higher priority */
  assignmentModuleIds?: string[];
  /** Custom token budget override (defaults to unitContent allocation) */
  maxTokens?: number;
}

export async function buildUnitContext(
  unitId: string,
  options: BuildContextOptions = {}
): Promise<string> {
  const supabase = await createClient();
  const budget = getBudget();
  const maxTokens = options.maxTokens ?? budget.unitContent;

  const { data: modules } = await supabase
    .from("modules")
    .select("*")
    .eq("unit_id", unitId)
    .order("position");

  if (!modules?.length) return "";

  const moduleIds = modules.map((m: Module) => m.id);
  const { data: content } = await supabase
    .from("content")
    .select("*")
    .in("module_id", moduleIds)
    .order("created_at");

  if (!content?.length) return "";

  // Group content by module
  const grouped = new Map<string, Content[]>();
  for (const c of content as Content[]) {
    const existing = grouped.get(c.module_id) || [];
    existing.push(c);
    grouped.set(c.module_id, existing);
  }

  // Build prioritized sections
  const priorityModuleIds = new Set(options.assignmentModuleIds ?? []);
  const sections: { title: string; body: string; priority: number }[] = [];

  for (const mod of modules as Module[]) {
    const modContent = grouped.get(mod.id) || [];
    if (!modContent.length) continue;

    // Modules related to the assignment get priority 1, others get 2
    const basePriority = priorityModuleIds.has(mod.id) ? 1 : 2;

    const moduleText = modContent
      .map((c) => {
        if (c.source_type === "video_transcript") {
          // Video content is pre-summarized at upload — tag it clearly for the AI
          return `### ${c.title} [VIDEO SUMMARY]\n${c.body}`;
        }
        return `### ${c.title} (${c.source_type})\n${c.body}`;
      })
      .join("\n\n");

    sections.push({
      title: `## Module: ${mod.title}`,
      body: moduleText,
      priority: basePriority,
    });
  }

  // Include unit-level professor preferences if available
  const { data: unit } = await supabase
    .from("units")
    .select("professor_preferences")
    .eq("id", unitId)
    .single();

  if (unit?.professor_preferences?.length) {
    const prefs = (unit.professor_preferences as { preference: string; source: string }[])
      .map((p) => `- ${p.preference} (from: ${p.source})`)
      .join("\n");
    sections.push({
      title: "## Professor Preferences",
      body: `The following preferences have been detected from lecture/tutorial videos:\n${prefs}`,
      priority: 1, // High priority — directly affects assignment quality
    });
  }

  // Include unit resources (textbooks) with lower priority
  const { data: resources } = await supabase
    .from("unit_resources")
    .select("title, body, metadata, resource_type, source_url")
    .eq("unit_id", unitId);

  if (resources?.length) {
    for (const r of resources) {
      if (r.resource_type === "web_textbook") {
        // For web textbooks: include TOC overview + any cached sections
        const meta = r.metadata as unknown as WebTextbookMetadata;
        if (meta?.toc?.length) {
          const tocSummary = formatTocOverview(r.title, meta.toc);
          sections.push({
            title: `## Web Textbook: ${r.title}`,
            body: tocSummary,
            priority: 3,
          });

          // Include cached sections (already fetched on-demand)
          if (meta.cachedSections) {
            for (const [sectionUrl, cached] of Object.entries(meta.cachedSections)) {
              const sectionTitle = findTocTitle(meta.toc, sectionUrl) || "Section";
              sections.push({
                title: `### ${r.title} — ${sectionTitle}`,
                body: cached.body,
                priority: 3,
              });
            }
          }

        }
      } else if (r.body) {
        // PDF textbooks: include full body as before
        sections.push({
          title: `## Resource: ${r.title}`,
          body: r.body,
          priority: 3,
        });
      }
    }
  }

  // Deduplicate by content hash (first 200 chars as fingerprint)
  const seen = new Set<string>();
  const deduplicated = sections.filter((s) => {
    const fingerprint = s.body.slice(0, 200);
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });

  // Select content within budget
  const selected = selectContentWithinBudget(deduplicated, maxTokens);

  const parts = selected.map((s) => `${s.title}\n${s.body}`);

  // Add a token usage note at the end
  const totalEstimate = selected.reduce(
    (sum, s) => sum + estimateTokens(s.body),
    0
  );
  parts.push(
    `\n---\n[Context: ~${totalEstimate.toLocaleString()} tokens of ${maxTokens.toLocaleString()} budget used]`
  );

  return parts.join("\n\n");
}

export async function buildAssignmentContext(assignmentId: string): Promise<{
  brief: string;
  unitContext: string;
}> {
  const supabase = await createClient();
  const budget = getBudget();

  const { data: assignment } = await supabase
    .from("assignments")
    .select("*")
    .eq("id", assignmentId)
    .single();

  if (!assignment) throw new Error("Assignment not found");

  let briefBody = assignment.brief || "";

  // If brief is empty but we have a stored PDF, try to re-extract
  if (!briefBody.trim() && assignment.file_path) {
    try {
      const { extractTextFromPdf } = await import("@/lib/parsers/pdf");
      const { data: fileData } = await supabase.storage
        .from("resources")
        .download(assignment.file_path);

      if (fileData) {
        const buffer = Buffer.from(await fileData.arrayBuffer());
        briefBody = await extractTextFromPdf(buffer);

        // Backfill the brief column so we don't re-extract every time
        if (briefBody.trim()) {
          await supabase
            .from("assignments")
            .update({ brief: briefBody })
            .eq("id", assignmentId);
        }
      }
    } catch (err) {
      console.error("Failed to re-extract PDF brief:", err);
    }
  }

  // Format rubric if available
  const rubricText = assignment.rubric?.length
    ? formatRubric(assignment.rubric as Record<string, unknown>[])
    : "";

  const briefText = `# ${assignment.title}\n\n${briefBody}\n\nDue: ${assignment.due_date || "TBD"}\nWeighting: ${assignment.weighting || "N/A"}%${rubricText ? `\n\n${rubricText}` : ""}`;

  // Truncate brief if massive
  const brief = truncateToTokenBudget(briefText, budget.assignmentBrief);

  const unitContext = await buildUnitContext(assignment.unit_id);

  return { brief, unitContext };
}

/** Format a TOC tree as a lightweight text overview for context injection */
function formatTocOverview(
  bookTitle: string,
  toc: TextbookTocEntry[],
  depth = 0
): string {
  const lines: string[] = [];
  if (depth === 0) {
    lines.push(`Available chapters/sections (fetch on demand):`);
  }
  for (const entry of toc) {
    const indent = "  ".repeat(depth);
    lines.push(`${indent}- ${entry.title}`);
    if (entry.children?.length) {
      lines.push(formatTocOverview(bookTitle, entry.children, depth + 1));
    }
  }
  return lines.join("\n");
}

/** Find a section title in a TOC tree by URL */
function findTocTitle(
  toc: TextbookTocEntry[],
  url: string
): string | null {
  for (const entry of toc) {
    if (entry.url === url) return entry.title;
    if (entry.children) {
      const found = findTocTitle(entry.children, url);
      if (found) return found;
    }
  }
  return null;
}
