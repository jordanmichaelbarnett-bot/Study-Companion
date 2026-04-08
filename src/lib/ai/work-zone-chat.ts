import ai from "@/lib/gemini";
import { WORK_ZONE_PROMPT } from "./prompts";
import { buildAssignmentContext } from "./context-builder";
import { getBudget, trimChatHistory, truncateToTokenBudget } from "./token-manager";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import type { ChatMessage } from "@/types/database";

export async function streamWorkZoneResponse(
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

  // Build full assignment context (budget-aware)
  let assignmentContext = "";
  if (session.assignment_id) {
    const { brief, unitContext } = await buildAssignmentContext(
      session.assignment_id
    );
    assignmentContext = `\n\n---\n\nASSIGNMENT BRIEF:\n${brief}\n\n---\n\nCOURSE CONTENT:\n${unitContext}`;
  }

  // Get chat history
  const { data: history } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at");

  const messages = (history || []) as ChatMessage[];

  // Trim history to fit within budget
  const trimmedMessages = trimChatHistory(messages, budget.chatHistory);

  // Convert history to Gemini format
  const geminiHistory = trimmedMessages.map((m) => ({
    role: m.role === "assistant" ? ("model" as const) : ("user" as const),
    parts: [{ text: m.content }],
  }));

  // Save user message
  await supabase.from("chat_messages").insert({
    session_id: sessionId,
    role: "user",
    content: userMessage,
  });

  // Build system prompt with context, within budget
  const isResuming = messages.length > 0;
  const resumeNote = isResuming
    ? "\n\nIMPORTANT: This is a resumed session. The student is picking up where they left off. Review the conversation history, acknowledge where they are, and continue guiding from the next logical step. Do NOT restart the session from the beginning."
    : "";

  const systemContent = truncateToTokenBudget(
    `${WORK_ZONE_PROMPT}${resumeNote}${assignmentContext}`,
    budget.systemPrompt + budget.assignmentBrief + budget.unitContent
  );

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
