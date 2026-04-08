import { YoutubeTranscript } from "youtube-transcript";

export interface TranscriptResult {
  text: string;
  videoId: string;
  title: string;
}

/**
 * Extract a YouTube video ID from a URL.
 */
export function extractVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/, // bare video ID
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/**
 * Fetch the transcript for a YouTube video.
 * Returns the full text joined with timestamps.
 */
export async function fetchYoutubeTranscript(url: string): Promise<TranscriptResult> {
  const videoId = extractVideoId(url);
  if (!videoId) {
    throw new Error("Invalid YouTube URL. Could not extract video ID.");
  }

  const segments = await YoutubeTranscript.fetchTranscript(videoId);

  if (!segments.length) {
    throw new Error("No transcript available for this video.");
  }

  // Join segments with timestamps for context
  const text = segments
    .map((s) => {
      const mins = Math.floor(s.offset / 60000);
      const secs = Math.floor((s.offset % 60000) / 1000);
      const timestamp = `[${mins}:${secs.toString().padStart(2, "0")}]`;
      return `${timestamp} ${s.text}`;
    })
    .join("\n");

  // Try to extract a title from the first few words
  const firstLine = segments[0]?.text || "";
  const title = `YouTube Transcript (${videoId})`;

  return { text, videoId, title };
}
