"use client";

import { useState, useRef, useEffect, useCallback, Fragment } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { StepFeedback } from "./step-feedback";
import {
  ArrowUp,
  ClipboardCheck,
  Loader2,
  GraduationCap,
  Play,
  AlertTriangle,
  Lightbulb,
  BookMarked,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/auth/auth-provider";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface WorkZoneProps {
  assignmentId: string;
  unitId: string;
  assignmentTitle: string;
}

// Parse [CALL-OUT: TYPE] ... [/CALL-OUT] blocks from AI messages
function parseCallouts(text: string) {
  const parts: { type: "text" | "callout"; content: string; calloutType?: string }[] = [];
  const regex = /\[CALL-OUT:\s*(WARNING|TIP|REFERENCE)\]\s*([\s\S]*?)\s*\[\/CALL-OUT\]/gi;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", content: text.slice(lastIndex, match.index) });
    }
    parts.push({
      type: "callout",
      calloutType: match[1].toUpperCase(),
      content: match[2].trim(),
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", content: text.slice(lastIndex) });
  }

  return parts;
}

const calloutStyles = {
  WARNING: {
    icon: AlertTriangle,
    bg: "bg-amber-50 dark:bg-amber-950/20",
    border: "border-amber-300 dark:border-amber-800",
    iconColor: "text-amber-600",
    label: "Heads up",
  },
  TIP: {
    icon: Lightbulb,
    bg: "bg-emerald-50 dark:bg-emerald-950/20",
    border: "border-emerald-300 dark:border-emerald-800",
    iconColor: "text-emerald-600",
    label: "Tip",
  },
  REFERENCE: {
    icon: BookMarked,
    bg: "bg-sky-50 dark:bg-sky-950/20",
    border: "border-sky-300 dark:border-sky-800",
    iconColor: "text-sky-600",
    label: "Reference",
  },
};

export function WorkZone({ assignmentId, unitId, assignmentTitle }: WorkZoneProps) {
  const { userId } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [feedback, setFeedback] = useState<{
    feedback: string; score: number; strengths: string[]; improvements: string[];
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load or create the work zone session
  useEffect(() => {
    async function init() {
      const supabase = createClient();

      // Look for an existing work zone session for this assignment
      const { data: sessions } = await supabase
        .from("chat_sessions")
        .select("id")
        .eq("assignment_id", assignmentId)
        .eq("title", "Work Zone")
        .limit(1);

      let sid: string;

      if (sessions && sessions.length > 0) {
        sid = sessions[0].id;

        // Load existing messages
        const { data: history } = await supabase
          .from("chat_messages")
          .select("role, content")
          .eq("session_id", sid)
          .order("created_at");

        if (history && history.length > 0) {
          setMessages(
            history.map((m) => ({
              role: m.role as "user" | "assistant",
              content: m.content,
            }))
          );
          setStarted(true);
        }
      } else {
        // Create a new work zone session
        const { data: newSession } = await supabase
          .from("chat_sessions")
          .insert({
            assignment_id: assignmentId,
            unit_id: unitId,
            title: "Work Zone",
          })
          .select("id")
          .single();

        sid = newSession!.id;
      }

      setSessionId(sid);
      setLoading(false);
    }
    init();
  }, [assignmentId, unitId]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 200) + "px";
    }
  }, [input]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!sessionId || isStreaming) return;

      setIsStreaming(true);

      // Only show user message if it's not the kickoff trigger
      const isKickoff = text === "__BEGIN_SESSION__";
      if (!isKickoff) {
        setMessages((prev) => [...prev, { role: "user", content: text }]);
      }

      try {
        const res = await fetch("/api/ai/work-zone", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, message: text }),
        });

        const reader = res.body?.getReader();
        const decoder = new TextDecoder();
        let assistantContent = "";

        setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

        while (reader) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split("\n").filter((l) => l.startsWith("data: "));

          for (const line of lines) {
            const data = line.slice(6);
            if (data === "[DONE]") break;

            try {
              const parsed = JSON.parse(data);
              if (parsed.text) {
                assistantContent += parsed.text;
                setMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1] = {
                    role: "assistant",
                    content: assistantContent,
                  };
                  return updated;
                });
              }
            } catch {
              // skip malformed chunks
            }
          }
        }
      } catch (err) {
        console.error("Work zone error:", err);
        toast.error("Failed to get response from tutor. Please try again.");
      } finally {
        setIsStreaming(false);
      }
    },
    [sessionId, isStreaming]
  );

  function handleSend() {
    if (!input.trim() || isStreaming) return;
    const text = input.trim();
    setInput("");
    sendMessage(text);
  }

  function handleBegin() {
    setStarted(true);
    sendMessage("__BEGIN_SESSION__");
  }

  function handleResume() {
    sendMessage(
      "I'm back. Where were we? Let's pick up from where we left off."
    );
  }

  async function handleReviewStep() {
    // Collect the last user message as the student's work
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUserMsg) return;

    setReviewing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ai/validate-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId,
          stepNumber: 1,
          stepTitle: assignmentTitle,
          content: lastUserMsg.content,
        }),
      });
      if (!res.ok) throw new Error("Review failed");
      const data = await res.json();
      setFeedback(data);
    } catch {
      toast.error("Failed to review work. Please try again.");
    } finally {
      setReviewing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Not started yet — show the launch screen
  if (!started) {
    return (
      <div className="flex h-full flex-col items-center justify-center animate-fade-in">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/8">
          <GraduationCap className="h-8 w-8 text-primary/70" />
        </div>
        <h2 className="text-[18px] font-semibold tracking-tight">
          Ready to begin?
        </h2>
        <p className="mt-2 max-w-[380px] text-center text-[14px] leading-relaxed text-muted-foreground">
          Your AI tutor will guide you through{" "}
          <span className="font-medium text-foreground">{assignmentTitle}</span>{" "}
          step by step — with call-outs, references, and feedback as you work.
        </p>
        <Button
          onClick={handleBegin}
          className="mt-8 gap-2 rounded-xl px-6"
          size="lg"
        >
          <Play className="h-4 w-4" />
          Begin Assignment
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="flex-1">
        <div className="mx-auto max-w-2xl px-4 py-6">
          <div className="space-y-5" aria-live="polite" aria-relevant="additions">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex animate-fade-in-up ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
                style={{ animationDelay: "50ms" }}
              >
                {msg.role === "assistant" && (
                  <div className="mr-3 mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <GraduationCap className="h-3.5 w-3.5 text-primary" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] ${
                    msg.role === "user"
                      ? "rounded-2xl rounded-br-md bg-primary px-4 py-3 text-[14px] leading-relaxed text-primary-foreground"
                      : "text-[14px] leading-relaxed"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <AssistantMessage content={msg.content} />
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                  {msg.role === "assistant" &&
                    isStreaming &&
                    i === messages.length - 1 && (
                      <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-foreground/60" />
                    )}
                </div>
              </div>
            ))}
          </div>
          <div ref={scrollRef} />
        </div>
      </ScrollArea>

      {/* Step feedback */}
      {feedback && (
        <div className="border-t px-4 py-3">
          <div className="mx-auto max-w-2xl">
            <StepFeedback {...feedback} />
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="border-t bg-background/80 backdrop-blur-sm">
        <div className="mx-auto max-w-2xl px-4 py-4">
          {/* Action buttons */}
          {messages.length > 0 && !isStreaming && (
            <div className="mb-3 flex justify-center gap-2">
              {messages[messages.length - 1].role === "assistant" && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 rounded-xl text-[13px]"
                  onClick={handleReviewStep}
                  disabled={reviewing || !messages.some((m) => m.role === "user")}
                >
                  {reviewing ? <Loader2 className="h-3 w-3 animate-spin" /> : <ClipboardCheck className="h-3 w-3" />}
                  {reviewing ? "Reviewing..." : "Review My Work"}
                </Button>
              )}
            </div>
          )}

          {/* Resume button — shown when returning to a paused session */}
          {messages.length > 0 &&
            !isStreaming &&
            messages[messages.length - 1].role === "user" && (
              <div className="mb-3 flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 rounded-xl text-[13px]"
                  onClick={handleResume}
                >
                  <Play className="h-3 w-3" />
                  Pick up where I left off
                </Button>
              </div>
            )}
          <div className="relative flex items-end rounded-2xl border bg-card shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-1 focus-within:ring-ring/20">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your work, ask a question, or say 'next step'..."
              rows={1}
              className="min-h-[44px] max-h-[200px] flex-1 resize-none border-0 bg-transparent px-4 py-3 text-[14px] shadow-none placeholder:text-muted-foreground/50 focus-visible:ring-0"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <div className="p-2">
              <Button
                onClick={handleSend}
                disabled={isStreaming || !input.trim()}
                size="icon"
                className="h-8 w-8 rounded-xl transition-all duration-200 disabled:opacity-30"
              >
                {isStreaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground/50">
            Your tutor is guiding you — submit your work for each step to get feedback.
          </p>
        </div>
      </div>
    </div>
  );
}

/* Renders assistant messages with inline call-out blocks */
function AssistantMessage({ content }: { content: string }) {
  const parts = parseCallouts(content);

  return (
    <div className="space-y-3">
      {parts.map((part, i) => {
        if (part.type === "callout" && part.calloutType) {
          const style =
            calloutStyles[part.calloutType as keyof typeof calloutStyles] ||
            calloutStyles.TIP;
          const Icon = style.icon;

          return (
            <div
              key={i}
              className={`my-2 flex gap-3 rounded-xl border-l-[3px] ${style.border} ${style.bg} p-3.5`}
            >
              <Icon
                className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`}
              />
              <div>
                <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {style.label}
                </p>
                <p className="text-[13px] leading-relaxed whitespace-pre-wrap">
                  {part.content}
                </p>
              </div>
            </div>
          );
        }

        return (
          <Fragment key={i}>
            <p className="whitespace-pre-wrap">{part.content}</p>
          </Fragment>
        );
      })}
    </div>
  );
}
