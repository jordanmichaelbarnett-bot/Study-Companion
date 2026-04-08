"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Header } from "@/components/layout/header";
import { StudyGuideView } from "@/components/assignments/study-guide-view";
import { ChatInterface } from "@/components/chat/chat-interface";
import { WorkZone } from "@/components/assignments/work-zone";
import { SubmissionReview } from "@/components/assignments/submission-review";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, BookOpen, MessageSquare, PenLine, FileCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/auth/auth-provider";
import type { Assignment, StudyGuide } from "@/types/database";
import { toast } from "sonner";

export default function AssignmentPage() {
  const { unitId, assignmentId } = useParams<{
    unitId: string;
    assignmentId: string;
  }>();
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [guide, setGuide] = useState<StudyGuide | null>(null);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const { userId } = useAuth();
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("guide");

  useEffect(() => {
    async function load() {
      const supabase = createClient();

      const { data: a } = await supabase
        .from("assignments")
        .select("*")
        .eq("id", assignmentId)
        .single();
      setAssignment(a);

      const { data: g } = await supabase
        .from("study_guides")
        .select("*")
        .eq("assignment_id", assignmentId)
        .single();
      setGuide(g);

      const { data: sessions } = await supabase
        .from("chat_sessions")
        .select("id")
        .eq("assignment_id", assignmentId)
        .limit(1);

      if (sessions && sessions.length > 0) {
        setChatSessionId(sessions[0].id);
      } else {
        const { data: newSession } = await supabase
          .from("chat_sessions")
          .insert({
            assignment_id: assignmentId,
            unit_id: unitId,
            title: a?.title || "Assignment Chat",
          })
          .select("id")
          .single();
        if (newSession) setChatSessionId(newSession.id);
      }

      setLoading(false);
    }
    load();
  }, [assignmentId, unitId]);

  async function handleAnalyze() {
    setAnalyzing(true);
    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId }),
      });
      if (!res.ok) {
        throw new Error("Analysis failed");
      }
      const data = await res.json();
      setGuide(data);
    } catch (err) {
      console.error("Analysis error:", err);
      toast.error("Failed to analyze assignment. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  }

  const handleStartStep = useCallback((_stepNumber: number) => {
    // Switch to the work zone tab when a step is started
    setActiveTab("work");
  }, []);

  if (loading) {
    return (
      <>
        <Header title="Loading..." />
        <div className="p-8 space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      </>
    );
  }

  return (
    <>
      <Header title={assignment?.title || "Assignment"} />
      <div className="flex-1 overflow-hidden">
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex h-full flex-col"
        >
          <div className="border-b px-8">
            <TabsList className="mt-2 h-10 rounded-xl bg-muted/50 p-1">
              <TabsTrigger
                value="guide"
                className="gap-2 rounded-lg text-[13px] data-[state=active]:shadow-sm"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Study Guide
              </TabsTrigger>
              <TabsTrigger
                value="work"
                className="gap-2 rounded-lg text-[13px] data-[state=active]:shadow-sm"
              >
                <PenLine className="h-3.5 w-3.5" />
                Begin Assignment
              </TabsTrigger>
              <TabsTrigger
                value="chat"
                className="gap-2 rounded-lg text-[13px] data-[state=active]:shadow-sm"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat with Tutor
              </TabsTrigger>
              <TabsTrigger
                value="submit"
                className="gap-2 rounded-lg text-[13px] data-[state=active]:shadow-sm"
              >
                <FileCheck className="h-3.5 w-3.5" />
                Submit
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="guide" className="flex-1 overflow-auto p-8">
            {guide ? (
              <StudyGuideView
                guide={guide}
                assignmentId={assignmentId}
                onStartStep={handleStartStep}
              />
            ) : (
              <div className="flex flex-col items-center py-20 animate-fade-in">
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/8">
                  <BookOpen className="h-7 w-7 text-primary/70" />
                </div>
                <p className="text-[16px] font-semibold tracking-tight">
                  No study guide yet
                </p>
                <p className="mt-1.5 max-w-[320px] text-center text-[13px] text-muted-foreground">
                  Generate a backwards-pass analysis to get a structured
                  approach for this assignment.
                </p>
                <Button
                  onClick={handleAnalyze}
                  disabled={analyzing}
                  className="mt-6 gap-2 rounded-xl"
                >
                  {analyzing && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {analyzing ? "Analyzing..." : "Generate Study Guide"}
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="work" className="flex-1 overflow-hidden">
            <WorkZone
              assignmentId={assignmentId}
              unitId={unitId}
              assignmentTitle={assignment?.title || "Assignment"}
            />
          </TabsContent>

          <TabsContent value="chat" className="flex-1 overflow-hidden">
            {chatSessionId ? (
              <ChatInterface sessionId={chatSessionId} />
            ) : (
              <p className="p-8 text-[14px] text-muted-foreground">
                Setting up chat session...
              </p>
            )}
          </TabsContent>

          <TabsContent value="submit" className="flex-1 overflow-auto">
            <SubmissionReview assignmentId={assignmentId} />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
