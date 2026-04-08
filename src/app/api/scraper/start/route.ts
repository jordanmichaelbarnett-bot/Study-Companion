import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { scrapeBlackboard } from "@/lib/scraper/blackboard";
import { countTokens } from "@/lib/ai/token-manager";

export async function POST(request: NextRequest) {
  const { unitId, url, credentials } = await request.json();

  if (!unitId || !url) {
    return new Response(
      JSON.stringify({ error: "unitId and url are required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const userId = await requireUserId();

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      const send = (data: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        const supabase = await createClient();

        // Verify the unit exists
        const { data: unit } = await supabase
          .from("units")
          .select("id")
          .eq("id", unitId)
          .single();

        if (!unit) {
          send({ status: "error", message: "Unit not found" });
          controller.close();
          return;
        }

        // Run the scraper
        for await (const event of scrapeBlackboard(url, credentials)) {
          if (event.status === "content" && "data" in event) {
            // Save extracted content to database
            const { data: contentData } = event;

            // Find or create module
            let moduleId: string;
            const { data: existingModule } = await supabase
              .from("modules")
              .select("id")
              .eq("unit_id", unitId)
              .eq("title", contentData.moduleTitle)
              .single();

            if (existingModule) {
              moduleId = existingModule.id;
            } else {
              const { data: modules } = await supabase
                .from("modules")
                .select("position")
                .eq("unit_id", unitId)
                .order("position", { ascending: false })
                .limit(1);

              const nextPosition = (modules?.[0]?.position ?? -1) + 1;

              const { data: newModule } = await supabase
                .from("modules")
                .insert({
                  unit_id: unitId,
                  title: contentData.moduleTitle,
                  position: nextPosition,
                })
                .select("id")
                .single();

              moduleId = newModule!.id;
            }

            // Save each content item
            for (const item of contentData.items) {
              const tokenCount = await countTokens(item.body);
              await supabase.from("content").insert({
                module_id: moduleId,
                title: item.title,
                body: item.body,
                source_type: "scraped_html",
                source_url: item.sourceUrl,
                token_count: tokenCount,
                metadata: { scrapedAt: new Date().toISOString() },
              });
            }

            send({
              status: "saving",
              message: `Saved ${contentData.items.length} items to "${contentData.moduleTitle}".`,
            });
          } else {
            send(event as unknown as Record<string, unknown>);
          }
        }
      } catch (err) {
        send({
          status: "error",
          message: err instanceof Error ? err.message : "Unknown error",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
