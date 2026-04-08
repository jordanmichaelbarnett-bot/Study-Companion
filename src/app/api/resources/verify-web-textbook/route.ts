import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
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

  // Special handling for OpenStax (React SPA — TOC is in embedded JSON, not links)
  const isOpenStax = url.includes("openstax.org");
  if (isOpenStax) {
    const openStaxToc = extractOpenStaxToc(html, url);
    if (openStaxToc.length > 0) {
      // Skip Gemini analysis — we have the full structured TOC
      const allEntries = flattenToc(openStaxToc);

      // Crawl all sections
      const cachedSections: Record<string, { body: string; fetchedAt: string }> = {};
      let totalTokens = 0;

      for (const entry of allEntries) {
        if (!entry.url) continue;
        try {
          const sectionRes = await fetch(entry.url, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            },
            signal: AbortSignal.timeout(12000),
          });
          if (!sectionRes.ok) continue;
          const sectionHtml = await sectionRes.text();
          const $s = cheerio.load(sectionHtml);
          $s("script, style, nav, footer, header, [role='navigation']").remove();

          const mainContent = $s("#main-content").html() || $s("main").html() || $s('[data-type="page"]').html() || $s("body").html() || "";
          const $c = cheerio.load(mainContent);
          $c("h1, h2, h3, h4, h5, h6").each((_, el) => {
            const $el = $c(el);
            const level = parseInt(el.tagName.charAt(1));
            $el.replaceWith(`\n${"#".repeat(level)} ${$el.text().trim()}\n`);
          });

          let textContent = $c.text().replace(/\n{3,}/g, "\n\n").replace(/[ \t]+/g, " ").trim();
          const { truncateToTokenBudget } = await import("@/lib/ai/token-manager");
          textContent = truncateToTokenBudget(textContent, 30000);

          if (textContent.length > 100) {
            cachedSections[entry.url] = { body: textContent, fetchedAt: new Date().toISOString() };
            totalTokens += Math.ceil(textContent.length / 4);
          }
        } catch {
          // Skip failed sections
        }
      }

      const metadata: WebTextbookMetadata = {
        toc: openStaxToc,
        accessible: true,
        verifiedAt: new Date().toISOString(),
        contentType: "full_textbook",
        cachedSections,
      };

      const supabase = await createClient();
      const { data: existing } = await supabase
        .from("unit_resources").select("id").eq("unit_id", unitId).eq("source_url", url).limit(1);

      if (existing?.length) {
        const { data, error } = await supabase
          .from("unit_resources")
          .update({ title, metadata, resource_type: "web_textbook", token_count: totalTokens })
          .eq("id", existing[0].id).select().single();
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ resource: data, accessible: true, reason: "OpenStax textbook", contentType: "full_textbook", tocCount: openStaxToc.length, sectionsFetched: Object.keys(cachedSections).length });
      }

      const { data, error } = await supabase
        .from("unit_resources")
        .insert({ unit_id: unitId, title, resource_type: "web_textbook", source_url: url, body: null, token_count: totalTokens, metadata })
        .select().single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ resource: data, accessible: true, reason: "OpenStax textbook", contentType: "full_textbook", tocCount: openStaxToc.length, sectionsFetched: Object.keys(cachedSections).length });
    }
  }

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

  // If few links found, try to discover the full TOC by checking common
  // textbook index patterns (parent directory, /contents, /toc pages)
  if (linkData.length < 5) {
    const tocUrls = discoverTocUrls(url);
    for (const tocUrl of tocUrls) {
      try {
        const tocRes = await fetch(tocUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          },
          signal: AbortSignal.timeout(10000),
        });
        if (!tocRes.ok) continue;
        const tocHtml = await tocRes.text();
        const $toc = cheerio.load(tocHtml);
        $toc("script, style, nav, footer, header").remove();

        $toc("a[href]").each((_, el) => {
          const $el = $toc(el);
          const text = $el.text().trim();
          const href = $el.attr("href");
          if (!text || !href || text.length < 3 || text.length > 200) return;
          let fullUrl: string;
          try {
            fullUrl = new URL(href, tocUrl).toString();
          } catch {
            return;
          }
          const depth = $el.parents("ul, ol, details").length;
          // Avoid duplicates
          if (!linkData.some((l) => l.href === fullUrl)) {
            linkData.push({ text, href: fullUrl, depth });
          }
        });

        // If we found many links from the TOC page, stop searching
        if (linkData.length >= 10) break;
      } catch {
        // Skip unreachable TOC URLs
      }
    }
  }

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

  // Crawl ALL TOC sections upfront so everything is available immediately
  const cachedSections: Record<string, { body: string; fetchedAt: string }> = {};
  const allEntries = flattenToc(analysis.toc);
  let totalTokens = 0;

  for (const entry of allEntries) {
    if (!entry.url) continue;
    try {
      const sectionRes = await fetch(entry.url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
        },
        signal: AbortSignal.timeout(12000),
      });
      if (!sectionRes.ok) continue;
      const contentType = sectionRes.headers.get("content-type") || "";
      if (!contentType.includes("text/html") && !contentType.includes("xhtml")) continue;

      const sectionHtml = await sectionRes.text();
      const $s = cheerio.load(sectionHtml);
      $s("script, style, nav, footer, header, [role='navigation'], .sidebar, #sidebar").remove();

      // Extract main content
      const mainContent =
        $s("main").html() || $s("article").html() || $s('[role="main"]').html() ||
        $s(".content").html() || $s(".chapter-content").html() || $s("body").html() || "";

      const $c = cheerio.load(mainContent);

      // Convert headings to markdown
      $c("h1, h2, h3, h4, h5, h6").each((_, el) => {
        const $el = $c(el);
        const level = parseInt(el.tagName.charAt(1));
        $el.replaceWith(`\n${"#".repeat(level)} ${$el.text().trim()}\n`);
      });
      $c("li").each((_, el) => { $c(el).replaceWith(`\n- ${$c(el).text().trim()}`); });

      let textContent = $c.text().replace(/\n{3,}/g, "\n\n").replace(/[ \t]+/g, " ").trim();

      // Truncate individual sections to keep things manageable
      const { truncateToTokenBudget } = await import("@/lib/ai/token-manager");
      textContent = truncateToTokenBudget(textContent, 30000);

      if (textContent.length > 100) {
        cachedSections[entry.url] = {
          body: textContent,
          fetchedAt: new Date().toISOString(),
        };
        totalTokens += Math.ceil(textContent.length / 4);
      }
    } catch {
      // Skip sections that fail to fetch
    }
  }

  // Store as a web_textbook resource with all content pre-fetched
  const metadata: WebTextbookMetadata = {
    toc: analysis.toc,
    accessible: true,
    verifiedAt: new Date().toISOString(),
    contentType: analysis.contentType,
    cachedSections,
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
    const { data, error } = await supabase
      .from("unit_resources")
      .update({ title, metadata, resource_type: "web_textbook", token_count: totalTokens })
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
      sectionsFetched: Object.keys(cachedSections).length,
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
      body: null,
      token_count: totalTokens,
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
    sectionsFetched: Object.keys(cachedSections).length,
  });
}

/** Flatten a TOC tree into a flat list of entries */
function flattenToc(toc: TextbookTocEntry[]): TextbookTocEntry[] {
  const result: TextbookTocEntry[] = [];
  for (const entry of toc) {
    result.push(entry);
    if (entry.children?.length) {
      result.push(...flattenToc(entry.children));
    }
  }
  return result;
}

/**
 * Discover potential TOC/index pages from a section URL.
 * Tries parent directories, common textbook platform patterns, etc.
 */
function discoverTocUrls(sectionUrl: string): string[] {
  const urls: string[] = [];
  try {
    const parsed = new URL(sectionUrl);
    const pathParts = parsed.pathname.split("/").filter(Boolean);

    // Try parent directory (e.g., /book/chapter7 → /book/)
    if (pathParts.length > 1) {
      const parentPath = "/" + pathParts.slice(0, -1).join("/");
      urls.push(`${parsed.origin}${parentPath}`);
    }

    // Try grandparent directory
    if (pathParts.length > 2) {
      const grandparentPath = "/" + pathParts.slice(0, -2).join("/");
      urls.push(`${parsed.origin}${grandparentPath}`);
    }

    // Common textbook platform TOC patterns
    const basePath = pathParts.length > 1
      ? "/" + pathParts.slice(0, -1).join("/")
      : "";
    for (const suffix of ["/contents", "/toc", "/index", "/table-of-contents"]) {
      urls.push(`${parsed.origin}${basePath}${suffix}`);
    }
  } catch {
    // Invalid URL
  }
  return urls;
}

/**
 * Extract TOC from OpenStax pages by parsing slug data from the HTML.
 * OpenStax is a React SPA — the TOC isn't in regular links but embedded as JSON/slugs.
 */
function extractOpenStaxToc(html: string, pageUrl: string): TextbookTocEntry[] {
  // Extract the book slug from the URL (e.g., "algebra-and-trigonometry")
  const bookMatch = pageUrl.match(/\/books\/([^/]+)/);
  if (!bookMatch) return [];
  const bookSlug = bookMatch[1];
  const baseUrl = `https://openstax.org/books/${bookSlug}/pages/`;

  // Extract all slugs from the HTML
  const slugRegex = /"slug":"([^"]+)"/g;
  const slugs = new Set<string>();
  let match;
  while ((match = slugRegex.exec(html)) !== null) {
    slugs.add(match[1]);
  }

  // Filter to section slugs (format: "1-1-section-name") and chapter intros ("1-introduction-...")
  const sectionSlugs = [...slugs]
    .filter((s) => /^\d+(-\d+)?-/.test(s) && s !== bookSlug)
    .sort((a, b) => {
      const [aCh, aSec] = parseSlugNumbers(a);
      const [bCh, bSec] = parseSlugNumbers(b);
      return aCh - bCh || aSec - bSec;
    });

  if (sectionSlugs.length === 0) return [];

  // Group into chapters
  const chapters = new Map<number, { intro: string | null; sections: string[] }>();
  for (const slug of sectionSlugs) {
    const [chNum, secNum] = parseSlugNumbers(slug);
    if (!chapters.has(chNum)) chapters.set(chNum, { intro: null, sections: [] });
    const ch = chapters.get(chNum)!;
    if (secNum === 0) {
      ch.intro = slug;
    } else {
      ch.sections.push(slug);
    }
  }

  // Build structured TOC
  const toc: TextbookTocEntry[] = [];
  for (const [chNum, ch] of [...chapters.entries()].sort((a, b) => a[0] - b[0])) {
    const chapterTitle = `Chapter ${chNum}`;
    const chapterUrl = ch.intro ? `${baseUrl}${ch.intro}` : (ch.sections[0] ? `${baseUrl}${ch.sections[0]}` : "");

    const children: TextbookTocEntry[] = ch.sections.map((slug) => ({
      title: formatSlugTitle(slug),
      url: `${baseUrl}${slug}`,
    }));

    toc.push({
      title: chapterTitle,
      url: chapterUrl,
      children: children.length > 0 ? children : undefined,
    });
  }

  return toc;
}

function parseSlugNumbers(slug: string): [number, number] {
  const match = slug.match(/^(\d+)-(\d+)-/);
  if (match) return [parseInt(match[1]), parseInt(match[2])];
  const introMatch = slug.match(/^(\d+)-/);
  if (introMatch) return [parseInt(introMatch[1]), 0];
  return [999, 999];
}

function formatSlugTitle(slug: string): string {
  // "1-1-real-numbers-algebra-essentials" → "1.1 Real Numbers Algebra Essentials"
  const match = slug.match(/^(\d+)-(\d+)-(.*)/);
  if (match) {
    const words = match[3].split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1));
    return `${match[1]}.${match[2]} ${words.join(" ")}`;
  }
  // "1-introduction-to-prerequisites" → "Introduction To Prerequisites"
  const introMatch = slug.match(/^\d+-(.*)/);
  if (introMatch) {
    return introMatch[1].split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }
  return slug;
}
