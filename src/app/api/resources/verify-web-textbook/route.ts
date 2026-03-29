import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import ai from "@/lib/gemini";
import * as cheerio from "cheerio";
import { verifyWebTextbookSchema } from "@/lib/validators";
import type { TextbookTocEntry, WebTextbookMetadata } from "@/types/database";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = verifyWebTextbookSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { url, unitId, title, authors, sections } = result.data;

  // Fetch the page
  let html: string;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error: `Could not access URL (HTTP ${res.status}). The textbook may require authentication.`,
          accessible: false,
        },
        { status: 422 }
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("xhtml")) {
      return NextResponse.json(
        {
          error: `URL returned ${contentType} instead of HTML. This may be a PDF or download link.`,
          accessible: false,
        },
        { status: 422 }
      );
    }

    html = await res.text();
  } catch (err) {
    return NextResponse.json(
      {
        error: `Failed to fetch URL: ${err instanceof Error ? err.message : "Network error"}`,
        accessible: false,
      },
      { status: 422 }
    );
  }

  // Extract TOC using cheerio first pass (structural extraction)
  const $ = cheerio.load(html);

  // Remove scripts, styles, nav, footer to clean up
  $("script, style, nav, footer, header, [role='navigation']").remove();

  // Get page title if available
  const pageTitle = $("title").text().trim() || title;

  // Extract all links with their hierarchy
  const linkData: { text: string; href: string; depth: number }[] = [];
  $("a[href]").each((_, el) => {
    const $el = $(el);
    const text = $el.text().trim();
    const href = $el.attr("href");
    if (!text || !href || text.length < 3 || text.length > 200) return;

    // Resolve relative URLs
    let fullUrl: string;
    try {
      fullUrl = new URL(href, url).toString();
    } catch {
      return;
    }

    // Estimate depth from nesting or heading context
    const depth = $el.parents("ul, ol, details").length;
    linkData.push({ text, href: fullUrl, depth });
  });

  // Get a text snapshot for Gemini to analyze (first 15K chars)
  const bodyText = $.text().replace(/\s+/g, " ").trim().slice(0, 15000);

  // Use Gemini to identify the TOC structure and verify accessibility
  const { truncateToTokenBudget } = await import("@/lib/ai/token-manager");
  const truncatedBody = truncateToTokenBudget(bodyText, 8000);
  const truncatedLinks = JSON.stringify(linkData.slice(0, 200));

  const geminiResponse = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `You are analyzing a web page that should be an online textbook or educational resource.

PAGE URL: ${url}
PAGE TITLE: ${pageTitle}
EXPECTED BOOK: ${title}${authors ? ` by ${authors}` : ""}

PAGE TEXT (first portion):
${truncatedBody}

LINKS FOUND ON PAGE:
${truncatedLinks}

Analyze this page and determine:
1. Is this an accessible online textbook? (Can you see actual content, not just a paywall/login page?)
2. Extract the table of contents as a structured hierarchy

Return ONLY valid JSON:
{
  "accessible": true/false,
  "reason": "brief explanation of accessibility status",
  "contentType": "full_textbook" | "chapter_listing" | "single_chapter" | "paywall" | "login_required" | "other",
  "toc": [
    {
      "title": "Chapter/Section title",
      "url": "full URL to that section",
      "children": [
        { "title": "Subsection", "url": "full URL" }
      ]
    }
  ]
}

Rules:
- Only include TOC entries that have clickable links to content pages
- Use full absolute URLs (resolve relative URLs against ${url})
- If this is a single chapter page with no TOC, return toc as a single entry with the current URL
- If behind a paywall/login, set accessible to false and return empty toc
- children array is optional — omit if no subsections`,
    config: { temperature: 0.1 },
  });

  const geminiText = geminiResponse.text ?? "";

  let analysis: {
    accessible: boolean;
    reason: string;
    contentType: string;
    toc: TextbookTocEntry[];
  };

  try {
    const jsonMatch = geminiText.match(/\{[\s\S]*\}/);
    analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : { accessible: false, reason: "Failed to parse", contentType: "other", toc: [] };
  } catch {
    analysis = { accessible: false, reason: "Failed to analyze page", contentType: "other", toc: [] };
  }

  if (!analysis.accessible) {
    return NextResponse.json({
      accessible: false,
      reason: analysis.reason,
      contentType: analysis.contentType,
    });
  }

  // Store as a web_textbook resource
  const metadata: WebTextbookMetadata = {
    toc: analysis.toc,
    accessible: true,
    verifiedAt: new Date().toISOString(),
    contentType: analysis.contentType,
  };

  const supabase = await createClient();

  // Check if this URL is already stored
  const { data: existing } = await supabase
    .from("unit_resources")
    .select("id")
    .eq("unit_id", unitId)
    .eq("source_url", url)
    .limit(1);

  if (existing?.length) {
    // Update existing resource
    const { data, error } = await supabase
      .from("unit_resources")
      .update({
        title,
        metadata,
        resource_type: "web_textbook",
      })
      .eq("id", existing[0].id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      resource: data,
      accessible: true,
      reason: analysis.reason,
      contentType: analysis.contentType,
      tocCount: analysis.toc.length,
    });
  }

  // Create new resource
  const { data, error } = await supabase
    .from("unit_resources")
    .insert({
      unit_id: unitId,
      title,
      resource_type: "web_textbook",
      source_url: url,
      body: null, // No body stored — sections fetched on demand
      token_count: 0,
      metadata,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    resource: data,
    accessible: true,
    reason: analysis.reason,
    contentType: analysis.contentType,
    tocCount: analysis.toc.length,
  });
}
