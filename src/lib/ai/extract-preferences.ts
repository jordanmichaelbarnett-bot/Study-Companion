import ai from "@/lib/gemini";
import { createClient } from "@/lib/supabase/server";

const EXTRACT_PREFERENCES_PROMPT = `You are analyzing lecture/tutorial video transcripts from a university professor. Extract any professor preferences — things the professor emphasizes about how they want assignments done, formatting preferences, calculation methods they prefer, common mistakes they warn about, or approaches they recommend.

Return a JSON array of preferences:
[
  { "preference": "what the professor prefers or emphasizes", "source": "which video/lecture this came from" }
]

Rules:
- Only extract clear, actionable preferences (not general teaching content)
- Include preferences about formatting, methodology, calculation approach, referencing style
- Include warnings the professor gives about common student mistakes
- Include any grading hints (what they look for, what loses marks)
- If no clear preferences are found, return an empty array []
- Return ONLY the JSON array, no other text`;

interface Preference {
  preference: string;
  source: string;
}

/**
 * Extract professor preferences from video transcripts for a unit.
 * Analyzes all video_transcript content and returns aggregated preferences.
 */
export async function extractPreferences(unitId: string): Promise<Preference[]> {
  const supabase = await createClient();

  // Get all video transcripts for this unit
  const { data: modules } = await supabase
    .from("modules")
    .select("id, title")
    .eq("unit_id", unitId);

  if (!modules?.length) return [];

  const moduleIds = modules.map((m) => m.id);
  const moduleMap = new Map(modules.map((m) => [m.id, m.title]));

  const { data: transcripts } = await supabase
    .from("content")
    .select("title, body, module_id")
    .in("module_id", moduleIds)
    .eq("source_type", "video_transcript");

  if (!transcripts?.length) return [];

  // Combine transcripts with source info
  const transcriptText = transcripts
    .map((t) => {
      const moduleName = moduleMap.get(t.module_id) || "Unknown Module";
      return `--- Transcript: "${t.title}" (${moduleName}) ---\n${t.body}`;
    })
    .join("\n\n");

  // Truncate if too long (leave room for prompt + response)
  const maxChars = 800000; // ~200K tokens
  const truncated = transcriptText.length > maxChars
    ? transcriptText.slice(0, maxChars) + "\n\n[Truncated — remaining transcripts omitted]"
    : transcriptText;

  const model = ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `${EXTRACT_PREFERENCES_PROMPT}\n\n${truncated}`,
    config: {
      responseMimeType: "application/json",
      temperature: 0.3,
    },
  });

  const result = await model;
  const text = result.text?.trim() || "[]";

  try {
    const preferences = JSON.parse(text) as Preference[];
    return Array.isArray(preferences) ? preferences : [];
  } catch {
    console.error("Failed to parse preferences JSON:", text);
    return [];
  }
}
