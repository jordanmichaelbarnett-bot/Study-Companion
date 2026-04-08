"use client";

import { useEffect, useState, useCallback } from "react";
import { Header } from "@/components/layout/header";
import { ChatInterface } from "@/components/chat/chat-interface";
import { SessionList } from "@/components/chat/session-list";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/auth/auth-provider";

interface SessionRow {
  id: string;
  title: string;
  assignment_id: string | null;
  unit_id: string | null;
  updated_at: string;
  chat_messages: { count: number }[];
}

export default function ChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const { userId } = useAuth();

  const loadSessions = useCallback(async () => {
    const res = await fetch("/api/chat/sessions");
    if (res.ok) {
      const data = await res.json();
      setSessions(data);
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    loadSessions().then(() => {
      // Auto-select most recent general chat session
    });
  }, [userId, loadSessions]);

  useEffect(() => {
    // Auto-select the most recent non-assignment session
    if (sessions.length > 0 && !sessionId) {
      const generalSession = sessions.find((s) => !s.assignment_id);
      if (generalSession) {
        setSessionId(generalSession.id);
      }
    }
  }, [sessions, sessionId]);

  async function handleCreateSession() {
    if (!userId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("chat_sessions")
      .insert({ title: "New Chat" })
      .select("id")
      .single();

    if (data) {
      setSessionId(data.id);
      loadSessions();
    }
  }

  function handleSessionUpdate() {
    loadSessions();
  }

  return (
    <>
      <Header title="Chat" description="Ask your AI tutor anything" />
      <div className="flex flex-1 overflow-hidden">
        {/* Session sidebar */}
        <div className="w-[240px] border-r">
          <SessionList
            sessions={sessions}
            activeSessionId={sessionId}
            onSelect={setSessionId}
            onCreate={handleCreateSession}
            onUpdate={handleSessionUpdate}
          />
        </div>

        {/* Chat area */}
        <div className="flex-1 overflow-hidden">
          {sessionId ? (
            <ChatInterface key={sessionId} sessionId={sessionId} />
          ) : (
            <div className="flex items-center justify-center py-20">
              <p className="text-[14px] text-muted-foreground animate-pulse">
                Select or create a chat session
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
