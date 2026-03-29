import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import ai from "@/lib/gemini";
import * as cheerio from "cheerio";
import { fetchSectionSchema } from "@/lib/validators";
import type { WebTextbookMetadata } from "@/types/database";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = fetchSectionSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { url, resourceId } = result.data;
  const supabase = await createClient();

  // Verify the resource exists
  const { data: resource } = await supabase
    .from("unit_resources")
    .select("*")
    .eq("id", resourceId)
    .single();

  if (!resource) {
    return NextResponse.json({ error: "Resource not found" }, { status: 404 });
  }

  const metadata = resource.metadata as unknown as WebTextbookMetadata;

  // Check if section is already cached
  if (metadata.cachedSections?.[url]) {
    const cached = metadata.cachedSections[url];
    return NextResponse.json({
      content: cached.body,
      cached: true,
      fetchedAt: cached.fetchedAt,
    });
  }

  // Fetch the section page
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
        { error: `Failed to fetch section (HTTP ${res.status})` },
        { status: 422 }
      );
    }

    html = await res.text();
  } catch (err) {
    return NextResponse.json(
      { error: `Network error: ${err instanceof Error ? err.message : "Unknown"}` },
      { status: 422 }
    );
  }

  // Parse HTML and extract content
  const $ = cheerio.load(html);

  // Remove non-content elements
  $("script, style, nav, footer, header, [role='navigation'], .sidebar, #sidebar, .menu, .nav").remove();

  // Find the main content area
  const mainContent =
    $("main").html() ||
    $("article").html() ||
    $('[role="main"]').html() ||
    $(".content").html() ||
    $(".chapter-content").html() ||
    $(".textbook-content").html() ||
    $("body").html() ||
    "";

  const $content = cheerio.load(mainContent);

  // Collect images that may contain important content (diagrams, equations, figures)
  const images: { src: string; alt: string; context: string }[] = [];
  $content("img").each((_, el) => {
    const $img = $content(el);
    const src = $img.attr("src");
    const alt = $img.attr("alt") || "";
    if (!src) return;

    // Resolve URL
    let fullSrc: string;
    try {
      fullSrc = new URL(src, url).toString();
    } catch {
      return;
    }

    // Get surrounding text for context
    const parent = $img.parent();
    const context = parent.text().trim().slice(0, 200);

    images.push({ src: fullSrc, alt, context });

    // Replace image with placeholder for text extraction
    $img.replaceWith(`[IMAGE: ${alt || "figure"}]`);
  });

  // Convert to clean text with structure preserved
  // Replace headings with markdown
  $content("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const $el = $content(el);
    const level = parseInt(el.tagName.charAt(1));
    const prefix = "#".repeat(level);
    $el.replaceWith(`\n${prefix} ${$el.text().trim()}\n`);
  });

  // Replace lists
  $content("li").each((_, el) => {
    const $el = $content(el);
    $el.replaceWith(`\n- ${$el.text().trim()}`);
  });

  // Replace tables with simple text representation
  $content("table").each((_, el) => {
    const $table = $content(el);
    const rows: string[] = [];
    $table.find("tr").each((_, tr) => {
      const cells: string[] = [];
      $content(tr)
        .find("th, td")
        .each((_, cell) => {
          cells.push($content(cell).text().trim());
        });
      rows.push(cells.join(" | "));
    });
    $table.replaceWith(`\n${rows.join("\n")}\n`);
  });

  let textContent = $content.text()
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+/g, " ")
    .trim();

  // Process images with Gemini multimodal if there are important ones
  const imageDescriptions: string[] = [];
  if (images.length > 0) {
    // Fetch up to 5 most relevant images (figures, diagrams, not icons)
    const relevantImages = images
      .filter((img) => {
        const src = img.src.toLowerCase();
        // Skip tiny icons, decorative images
        return (
          !src.includes("icon") &&
          !src.includes("logo") &&
          !src.includes("avatar") &&
          !src.includes("button") &&
          (img.alt.length > 3 || img.context.length > 20)
        );
      })
      .slice(0, 5);

    for (const img of relevantImages) {
      try {
        const imgRes = await fetch(img.src, {
          signal: AbortSignal.timeout(8000),
        });
        if (!imgRes.ok) continue;

        const contentType = imgRes.headers.get("content-type") || "";
        if (!contentType.startsWith("image/")) continue;

        const buffer = await imgRes.arrayBuffer();
        const base64 = Buffer.from(buffer).toString("base64");

        // Use Gemini to describe the image
        const description = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType: contentType,
                    data: base64,
                  },
                },
                {
                  text: `Describe this educational image/diagram/figure concisely for a study guide. Context: ${img.alt}. ${img.context}. Focus on data, labels, relationships, and key information. If it contains equations, transcribe them. Keep under 200 words.`,
                },
              ],
            },
          ],
          config: { temperature: 0.1 },
        });

        const desc = description.text?.trim();
        if (desc) {
          imageDescriptions.push(
            `[Figure: ${img.alt || "diagram"}]\n${desc}`
          );
        }
      } catch {
        // Skip images that can't be processed
        imageDescriptions.push(
          `[Figure: ${img.alt || "image"} — could not be processed]`
        );
      }
    }
  }

  // Append image descriptions to content
  if (imageDescriptions.length > 0) {
    textContent += "\n\n---\nFIGURES AND DIAGRAMS:\n" + imageDescriptions.join("\n\n");
  }

  // Truncate if massive
  const { truncateToTokenBudget } = await import("@/lib/ai/token-manager");
  const truncated = truncateToTokenBudget(textContent, 30000);

  // Cache the section in resource metadata
  const cachedSections = metadata.cachedSections || {};
  cachedSections[url] = {
    body: truncated,
    fetchedAt: new Date().toISOString(),
  };

  await supabase
    .from("unit_resources")
    .update({
      metadata: { ...metadata, cachedSections },
    })
    .eq("id", resourceId);

  return NextResponse.json({
    content: truncated,
    cached: false,
    imageCount: imageDescriptions.length,
    fetchedAt: new Date().toISOString(),
  });
}
