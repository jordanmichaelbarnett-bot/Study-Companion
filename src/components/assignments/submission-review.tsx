"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  FileCheck,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Send,
} from "lucide-react";
import { toast } from "sonner";

interface SubmissionReviewProps {
  assignmentId: string;
}

interface ReviewResult {
  review_summary: string;
  rubric_scores: { criterion: string; score: number; max: number; comment: string }[];
  overall_score: number;
  strengths: string[];
  improvements: string[];
  ready_to_submit: boolean;
}

export function SubmissionReview({ assignmentId }: SubmissionReviewProps) {
  const [content, setContent] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleReview() {
    if (!content.trim()) return;
    setReviewing(true);
    setReview(null);

    try {
      const res = await fetch("/api/ai/review-submission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, content: content.trim() }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Review failed");
      }

      const data = await res.json();
      setReview(data);
      toast.success("Review complete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Review failed");
    } finally {
      setReviewing(false);
    }
  }

  return (
    <div className="space-y-5 p-8">
      {/* Submission input */}
      <Card className="animate-fade-in-up">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-[15px]">
            <FileCheck className="h-4 w-4" />
            Submit for Review
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-[13px] text-muted-foreground">
            Paste your completed assignment work below. The AI tutor will review
            it against the rubric and course material.
          </p>
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste your assignment content here..."
            className="min-h-[200px] rounded-xl text-[14px]"
          />
          <Button
            onClick={handleReview}
            disabled={reviewing || !content.trim()}
            className="gap-2 rounded-xl"
          >
            {reviewing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {reviewing ? "Reviewing..." : "Review Submission"}
          </Button>
        </CardContent>
      </Card>

      {/* Review results */}
      {review && (
        <>
          {/* Overall score */}
          <Card className="animate-fade-in-up border-primary/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-[15px]">Review Results</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge
                    className={`rounded-lg border-0 text-[14px] font-bold ${
                      review.overall_score >= 75
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                        : review.overall_score >= 50
                          ? "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"
                          : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400"
                    }`}
                  >
                    {review.overall_score}%
                  </Badge>
                  {review.ready_to_submit ? (
                    <Badge className="rounded-lg border-0 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
                      Ready
                    </Badge>
                  ) : (
                    <Badge className="rounded-lg border-0 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400">
                      Needs work
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="prose prose-sm max-w-none text-[13px] leading-relaxed">
                <p>{review.review_summary}</p>
              </div>

              {/* Rubric scores */}
              {review.rubric_scores.length > 0 && (
                <div className="space-y-3">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Rubric Breakdown
                  </p>
                  {review.rubric_scores.map((rs, i) => (
                    <div key={i} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-medium">{rs.criterion}</span>
                        <span className="text-muted-foreground">
                          {rs.score}/{rs.max}
                        </span>
                      </div>
                      <Progress
                        value={(rs.score / rs.max) * 100}
                        className="h-1.5"
                      />
                      <p className="text-[12px] text-muted-foreground">{rs.comment}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Strengths & improvements */}
              <div className="grid gap-4 sm:grid-cols-2">
                {review.strengths.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[12px] font-semibold text-emerald-600">Strengths</p>
                    {review.strengths.map((s, i) => (
                      <div key={i} className="flex items-start gap-2 text-[13px]">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                )}
                {review.improvements.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[12px] font-semibold text-amber-600">To Improve</p>
                    {review.improvements.map((imp, i) => (
                      <div key={i} className="flex items-start gap-2 text-[13px]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span>{imp}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Final submit action */}
              <div className="flex items-center justify-end gap-3 border-t pt-4">
                <Button
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => { setReview(null); setContent(""); }}
                >
                  Revise
                </Button>
                <Button
                  className="gap-2 rounded-xl"
                  onClick={() => {
                    setSubmitted(true);
                    toast.success("Assignment marked as complete!");
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark as Final
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Success state */}
      {submitted && (
        <Card className="animate-fade-in-up border-emerald-200 dark:border-emerald-800">
          <CardContent className="flex flex-col items-center py-10">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950/30">
              <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            </div>
            <p className="text-[16px] font-semibold">Assignment Complete</p>
            <p className="mt-1.5 max-w-[320px] text-center text-[13px] text-muted-foreground">
              You&apos;ve marked this assignment as final. Review your work against the rubric one more time before submitting to your university.
            </p>
            <Button
              variant="outline"
              className="mt-5 rounded-xl"
              onClick={() => setSubmitted(false)}
            >
              Re-open for editing
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
