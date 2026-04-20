"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowUp, Loader2, GraduationCap } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function ChatInterface({ sessionId }: { sessionId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 200) + "px";
    }
  }, [input]);

  async function handleSend() {
    if (!input.trim() || isStreaming) return;

    const userMessage = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsStreaming(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message: userMessage }),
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
            // Skip malformed chunks
          }
        }
      }
    } catch (err) {
      console.error("Chat error:", err);
      toast.error("Failed to send message. Please try again.");
    } finally {
      setIsStreaming(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="flex-1">
        <div className="mx-auto max-w-2xl px-4 py-6">
          {messages.length === 0 && (
            <div className="flex flex-col items-center py-24 animate-fade-in">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/8">
                <GraduationCap className="h-7 w-7 text-primary/70" />
              </div>
              <p className="text-[17px] font-semibold tracking-tight">
                Your AI tutor is ready
              </p>
              <p className="mt-1.5 max-w-[340px] text-center text-[13px] leading-relaxed text-muted-foreground">
                Ask about your course material, get help with assignments, or
                explore concepts in depth.
              </p>
            </div>
          )}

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
                      : "prose prose-sm max-w-none text-[14px] leading-relaxed dark:prose-invert"
                  }`}
                >
                  {msg.role === "user" ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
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

      {/* Input area */}
      <div className="border-t bg-background/80 backdrop-blur-sm">
        <div className="mx-auto max-w-2xl px-4 py-4">
          <div className="relative flex items-end rounded-2xl border bg-card shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-1 focus-within:ring-ring/20">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask your tutor..."
              aria-label="Message to tutor"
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
                aria-label={isStreaming ? "Sending message" : "Send message"}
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
            Your AI tutor guides you — it won&apos;t write your assignments for you.
          </p>
        </div>
      </div>
    </div>
  );
}
