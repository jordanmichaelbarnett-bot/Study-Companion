import ai from "@/lib/gemini";
import { SYSTEM_PROMPT } from "./prompts";
import { buildUnitContext } from "./context-builder";
import { getBudget, trimChatHistory, truncateToTokenBudget } from "./token-manager";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import type { ChatMessage } from "@/types/database";

export async function streamChatResponse(
  sessionId: string,
  userMessage: string
) {
  const userId = await requireUserId();
  const supabase = await createClient();
  const budget = getBudget();

  const { data: session } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (!session) throw new Error("Session not found");

  // Build context from the unit if available (budget-aware)
  let context = "";
  if (session.unit_id) {
    context = await buildUnitContext(session.unit_id);
  }

  // Get chat history with a reasonable limit
  const { data: history } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at");

  // Trim history to fit within chat history budget
  const trimmedHistory = trimChatHistory(
    (history as ChatMessage[]) || [],
    budget.chatHistory
  );

  // Convert history to Gemini format (role: "model" instead of "assistant")
  const geminiHistory = trimmedHistory.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  // Save user message
  await supabase.from("chat_messages").insert({
    session_id: sessionId,
    role: "user",
    content: userMessage,
  });

  // Build system instruction within budget
  const systemContent = context
    ? truncateToTokenBudget(
        `${SYSTEM_PROMPT}\n\n---\n\nCOURSE CONTENT:\n${context}`,
        budget.systemPrompt + budget.unitContent
      )
    : SYSTEM_PROMPT;

  const chat = ai.chats.create({
    model: "gemini-2.5-flash",
    config: {
      systemInstruction: systemContent,
    },
    history: geminiHistory,
  });

  const stream = await chat.sendMessageStream({
    message: userMessage,
  });

  return stream;
}
