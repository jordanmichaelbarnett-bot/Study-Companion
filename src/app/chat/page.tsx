"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/layout/header";
import { ChatInterface } from "@/components/chat/chat-interface";
import { createClient } from "@/lib/supabase/client";

export default function ChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    async function getOrCreateSession() {
      const supabase = createClient();

      const { data: sessions } = await supabase
        .from("chat_sessions")
        .select("id")
        .is("assignment_id", null)
        .order("created_at", { ascending: false })
        .limit(1);

      if (sessions && sessions.length > 0) {
        setSessionId(sessions[0].id);
      } else {
        const { data: newSession } = await supabase
          .from("chat_sessions")
          .insert({ title: "General Chat" })
          .select("id")
          .single();
        if (newSession) setSessionId(newSession.id);
      }
    }
    getOrCreateSession();
  }, []);

  return (
    <>
      <Header title="Chat" description="Ask your AI tutor anything" />
      <div className="flex-1 overflow-hidden">
        {sessionId ? (
          <ChatInterface sessionId={sessionId} />
        ) : (
          <div className="flex items-center justify-center py-20">
            <p className="text-[14px] text-muted-foreground animate-pulse">
              Loading chat...
            </p>
          </div>
        )}
      </div>
    </>
  );
}
