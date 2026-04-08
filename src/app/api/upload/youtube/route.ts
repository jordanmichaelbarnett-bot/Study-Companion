import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchYoutubeTranscript } from "@/lib/parsers/youtube";
import { countTokens } from "@/lib/ai/token-manager";
import ai from "@/lib/gemini";
import { z } from "zod";

const youtubeUploadSchema = z.object({
  moduleId: z.uuid(),
  url: z.string().min(1, "YouTube URL is required"),
  title: z.string().optional(),
});

/**
 * Summarize a video transcript into a compact concept reference.
 * These are third-party educational videos (Khan Academy, etc.) — not professor recordings.
 * Focus on concepts, formulas, and worked examples the AI tutor can reference quickly.
 */
async function summarizeTranscript(transcript: string, videoTitle: string): Promise<string> {
  const result = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Summarize this educational video transcript into a compact concept reference. Extract:

1. **Key Concepts** — definitions, principles, and core ideas explained
2. **Formulas & Methods** — any equations, calculation steps, or procedures demonstrated
3. **Worked Examples** — brief summary of examples (inputs → approach → result)
4. **Common Pitfalls** — mistakes or misconceptions addressed in the video

Keep it concise and structured. Use bullet points. This summary will be used by an AI tutor to quickly explain concepts to a student, so prioritize clarity and accuracy.

VIDEO: ${videoTitle}
TRANSCRIPT:
${transcript.slice(0, 400000)}`,
    config: { temperature: 0.2 },
  });

  return result.text?.trim() || transcript.slice(0, 2000);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = youtubeUploadSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { moduleId, url, title: customTitle } = result.data;

  try {
    const transcript = await fetchYoutubeTranscript(url);
    const videoTitle = customTitle || transcript.title;

    // Summarize for token efficiency — full transcript stored in metadata
    const summary = await summarizeTranscript(transcript.text, videoTitle);
    const summaryTokens = await countTokens(summary);

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("content")
      .insert({
        module_id: moduleId,
        title: videoTitle,
        body: summary, // Compact summary as the body (used in AI context)
        source_type: "video_transcript",
        source_url: url,
        token_count: summaryTokens,
        metadata: {
          videoId: transcript.videoId,
          extractedAt: new Date().toISOString(),
          fullTranscriptLength: transcript.text.length,
          fullTranscriptTokens: Math.ceil(transcript.text.length / 4),
          summarized: true,
        },
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch transcript" },
      { status: 422 }
    );
  }
}

