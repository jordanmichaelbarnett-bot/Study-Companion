import { NextRequest } from "next/server";
import { streamChatResponse } from "@/lib/ai/chat-with-context";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { recordUsage } from "@/lib/ai/token-usage-tracker";
import { estimateTokens } from "@/lib/ai/token-manager";
import { chatMessageSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = chatMessageSchema.safeParse(body);

  if (!result.success) {
    return new Response(
      JSON.stringify({ error: result.error.issues[0]?.message ?? "Invalid input" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const { sessionId, message } = result.data;
  const userId = await requireUserId();

  const stream = await streamChatResponse(sessionId, message);

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      let fullResponse = "";

      try {
        for await (const chunk of stream) {
          const text = chunk.text ?? "";
          if (text) {
            fullResponse += text;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ text })}\n\n`)
            );
          }
        }

        // Save assistant message
        const supabase = await createClient();
        await supabase.from("chat_messages").insert({
          session_id: sessionId,
          role: "assistant",
          content: fullResponse,
        });

        // Track token usage
        recordUsage(estimateTokens(fullResponse));

        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Unknown error";
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ error: errorMessage })}\n\n`
          )
        );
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
