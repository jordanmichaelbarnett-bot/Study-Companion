import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import ai from "@/lib/gemini";
import { detectResourcesSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = detectResourcesSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { unitId } = result.data;

  const supabase = await createClient();

  // Get all module content for this unit
  const { data: modules } = await supabase
    .from("modules")
    .select("id, title")
    .eq("unit_id", unitId);

  if (!modules?.length) {
    return NextResponse.json({ textbooks: [] });
  }

  const moduleIds = modules.map((m) => m.id);
  const { data: content } = await supabase
    .from("content")
    .select("title, body")
    .in("module_id", moduleIds);

  if (!content?.length) {
    return NextResponse.json({ textbooks: [] });
  }

  // Combine all content text, truncated to fit within budget
  const { truncateToTokenBudget } = await import("@/lib/ai/token-manager");
  const rawText = content.map((c) => c.body).join("\n\n");
  const combinedText = truncateToTokenBudget(rawText, 30000);

  // Use Gemini to detect textbook references
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Analyze the following course content and extract ALL references to textbooks, reference books, and reading materials. Look for:
- Book titles mentioned by name
- References like "click the book icon" followed by book/section references
- "Read through Section X.X of [Book Name]"
- "located in MyReadings"
- Any ISBN numbers
- URLs or links to online/web-based textbook platforms (e.g. links to publisher sites, open textbook sites, university-hosted content)
- References to online reading platforms or digital textbook portals

For each textbook found, provide:
- title: the full book title as mentioned
- authors: author(s) if mentioned (empty string if not)
- sections: array of specific sections/chapters referenced (e.g. ["1.1", "1.3", "6.1"])
- searchQuery: a good Google Scholar search query to find this book
- url: if a direct URL to the online textbook was found in the content, include it here. If the textbook appears to be web-based (hosted online, accessible via browser), include the URL. If no URL found, use empty string.

Return ONLY a JSON array, no other text:
[{"title": "...", "authors": "...", "sections": ["..."], "searchQuery": "...", "url": ""}]

If no textbooks are found, return an empty array: []

COURSE CONTENT:
${combinedText}`,
    config: {
      temperature: 0.1,
    },
  });

  const text = response.text ?? "";

  try {
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    const textbooks = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
    return NextResponse.json({ textbooks });
  } catch {
    return NextResponse.json({ textbooks: [] });
  }
}
