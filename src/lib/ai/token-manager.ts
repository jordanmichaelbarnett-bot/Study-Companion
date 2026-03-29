import ai from "@/lib/gemini";

const MODEL = "gemini-2.5-flash";

// Gemini 2.5 Flash context window: 1,048,576 tokens
// Reserve 20% for response generation
const MAX_CONTEXT_TOKENS = 1_048_576;
const RESPONSE_RESERVE = Math.floor(MAX_CONTEXT_TOKENS * 0.2);
const AVAILABLE_BUDGET = MAX_CONTEXT_TOKENS - RESPONSE_RESERVE;

// Budget allocation percentages
const BUDGET_ALLOCATION = {
  systemPrompt: 0.05, // 5% for system prompt
  assignmentBrief: 0.1, // 10% for assignment brief + rubric
  chatHistory: 0.15, // 15% for conversation history
  unitContent: 0.7, // 70% for module content + resources
} as const;

export interface TokenBudget {
  total: number;
  systemPrompt: number;
  assignmentBrief: number;
  chatHistory: number;
  unitContent: number;
}

export function getBudget(): TokenBudget {
  return {
    total: AVAILABLE_BUDGET,
    systemPrompt: Math.floor(AVAILABLE_BUDGET * BUDGET_ALLOCATION.systemPrompt),
    assignmentBrief: Math.floor(
      AVAILABLE_BUDGET * BUDGET_ALLOCATION.assignmentBrief
    ),
    chatHistory: Math.floor(AVAILABLE_BUDGET * BUDGET_ALLOCATION.chatHistory),
    unitContent: Math.floor(AVAILABLE_BUDGET * BUDGET_ALLOCATION.unitContent),
  };
}

/**
 * Count tokens accurately using the Gemini API.
 * Falls back to heuristic if the API call fails.
 */
export async function countTokens(text: string): Promise<number> {
  if (!text) return 0;

  try {
    const response = await ai.models.countTokens({
      model: MODEL,
      contents: text,
    });
    return response.totalTokens ?? estimateTokens(text);
  } catch {
    return estimateTokens(text);
  }
}

/**
 * Fast heuristic token estimate (no API call).
 * ~4 chars per token for English text.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Truncate text to fit within a token budget.
 * Cuts at paragraph boundaries when possible.
 */
export function truncateToTokenBudget(
  text: string,
  maxTokens: number
): string {
  const estimated = estimateTokens(text);
  if (estimated <= maxTokens) return text;

  // Approximate character limit (4 chars/token, with safety margin)
  const charLimit = Math.floor(maxTokens * 3.8);

  // Try to cut at a paragraph boundary
  const truncated = text.slice(0, charLimit);
  const lastParagraph = truncated.lastIndexOf("\n\n");

  if (lastParagraph > charLimit * 0.8) {
    return truncated.slice(0, lastParagraph) + "\n\n[... content truncated to fit context window]";
  }

  // Fall back to sentence boundary
  const lastSentence = truncated.lastIndexOf(". ");
  if (lastSentence > charLimit * 0.8) {
    return truncated.slice(0, lastSentence + 1) + "\n\n[... content truncated to fit context window]";
  }

  return truncated + "\n\n[... content truncated to fit context window]";
}

/**
 * Trim chat history to fit within a token budget.
 * Keeps the most recent messages, drops oldest first.
 * Always keeps at least the last 4 messages for continuity.
 */
export function trimChatHistory(
  messages: { role: string; content: string }[],
  maxTokens: number
): { role: string; content: string }[] {
  if (messages.length === 0) return messages;

  // Start from the end and accumulate tokens
  let tokenCount = 0;
  let startIndex = messages.length;

  for (let i = messages.length - 1; i >= 0; i--) {
    const msgTokens = estimateTokens(messages[i].content);
    if (tokenCount + msgTokens > maxTokens && startIndex < messages.length - 3) {
      break;
    }
    tokenCount += msgTokens;
    startIndex = i;
  }

  const trimmed = messages.slice(startIndex);

  // If we trimmed messages, prepend a note
  if (startIndex > 0) {
    return [
      {
        role: "user",
        content: `[System note: ${startIndex} earlier messages were trimmed to fit the context window. The conversation continues from here.]`,
      },
      ...trimmed,
    ];
  }

  return trimmed;
}

/**
 * Prioritize and select content to fit within a token budget.
 * Assigns priority: module content related to assignment > other modules > resources.
 */
export function selectContentWithinBudget(
  sections: { title: string; body: string; priority: number }[],
  maxTokens: number
): { title: string; body: string }[] {
  // Sort by priority (lower number = higher priority)
  const sorted = [...sections].sort((a, b) => a.priority - b.priority);

  const selected: { title: string; body: string }[] = [];
  let remainingTokens = maxTokens;

  for (const section of sorted) {
    const sectionTokens = estimateTokens(section.body);

    if (sectionTokens <= remainingTokens) {
      selected.push({ title: section.title, body: section.body });
      remainingTokens -= sectionTokens;
    } else if (remainingTokens > 500) {
      // Truncate the last section that partially fits
      const truncated = truncateToTokenBudget(section.body, remainingTokens);
      selected.push({ title: section.title, body: truncated });
      break;
    }
  }

  return selected;
}
