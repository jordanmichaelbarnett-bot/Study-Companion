"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MessageSquare,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
} from "lucide-react";
import { toast } from "sonner";

interface Session {
  id: string;
  title: string;
  assignment_id: string | null;
  unit_id: string | null;
  updated_at: string;
  chat_messages: { count: number }[];
}

interface SessionListProps {
  sessions: Session[];
  activeSessionId: string | null;
  onSelect: (sessionId: string) => void;
  onCreate: () => void;
  onUpdate: () => void;
}

export function SessionList({
  sessions,
  activeSessionId,
  onSelect,
  onCreate,
  onUpdate,
}: SessionListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  async function handleRename(sessionId: string) {
    if (!editTitle.trim()) {
      setEditingId(null);
      return;
    }

    try {
      const res = await fetch("/api/chat/sessions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, title: editTitle.trim() }),
      });

      if (!res.ok) throw new Error("Failed to rename");
      onUpdate();
    } catch {
      toast.error("Failed to rename session");
    } finally {
      setEditingId(null);
    }
  }

  async function handleDelete(sessionId: string) {
    try {
      const res = await fetch("/api/chat/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });

      if (!res.ok) throw new Error("Failed to delete");
      toast.success("Session deleted");
      onUpdate();
    } catch {
      toast.error("Failed to delete session");
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-[13px] font-semibold">Chat Sessions</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={onCreate}
          className="h-7 gap-1.5 rounded-lg px-2 text-[12px]"
        >
          <Plus className="h-3 w-3" />
          New
        </Button>
      </div>

      <div className="flex-1 overflow-auto">
        {sessions.length === 0 ? (
          <p className="p-4 text-center text-[13px] text-muted-foreground">
            No sessions yet
          </p>
        ) : (
          <div className="space-y-0.5 p-2">
            {sessions.map((session) => {
              const isActive = session.id === activeSessionId;
              const isEditing = session.id === editingId;
              const msgCount = session.chat_messages?.[0]?.count ?? 0;

              return (
                <div
                  key={session.id}
                  className={cn(
                    "group flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] transition-colors cursor-pointer",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-muted/50"
                  )}
                  onClick={() => !isEditing && onSelect(session.id)}
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-50" />

                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-1">
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRename(session.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        className="h-6 rounded-md px-1.5 text-[12px]"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                      />
                      <button
                        onClick={(e) => { e.stopPropagation(); handleRename(session.id); }}
                        className="rounded p-0.5 hover:bg-muted"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditingId(null); }}
                        className="rounded p-0.5 hover:bg-muted"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="flex-1 truncate">{session.title}</span>
                      <span className="text-[11px] text-muted-foreground/50">
                        {msgCount}
                      </span>
                      <div className="hidden items-center gap-0.5 group-hover:flex">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(session.id);
                            setEditTitle(session.title);
                          }}
                          className="rounded p-0.5 hover:bg-muted"
                          aria-label={`Rename "${session.title}"`}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(session.id);
                          }}
                          className="rounded p-0.5 hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Delete "${session.title}"`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
