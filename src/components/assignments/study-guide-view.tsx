"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  Lightbulb,
  Info,
  GraduationCap,
  CheckCircle,
  Circle,
  Play,
  Loader2,
} from "lucide-react";
import type { StudyGuide, AssignmentProgress } from "@/types/database";

const calloutConfig = {
  warning: {
    icon: AlertTriangle,
    bg: "bg-amber-50 dark:bg-amber-950/20",
    border: "border-amber-300 dark:border-amber-800",
    iconColor: "text-amber-600",
  },
  tip: {
    icon: Lightbulb,
    bg: "bg-emerald-50 dark:bg-emerald-950/20",
    border: "border-emerald-300 dark:border-emerald-800",
    iconColor: "text-emerald-600",
  },
  info: {
    icon: Info,
    bg: "bg-sky-50 dark:bg-sky-950/20",
    border: "border-sky-300 dark:border-sky-800",
    iconColor: "text-sky-600",
  },
};

interface StudyGuideViewProps {
  guide: StudyGuide;
  assignmentId: string;
  onStartStep?: (stepNumber: number) => void;
}

export function StudyGuideView({
  guide,
  assignmentId,
  onStartStep,
}: StudyGuideViewProps) {
  const [progress, setProgress] = useState<AssignmentProgress[]>([]);
  const [loadingStep, setLoadingStep] = useState<number | null>(null);

  const fetchProgress = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/progress?assignmentId=${assignmentId}`
      );
      if (res.ok) {
        const data = await res.json();
        setProgress(data);
      }
    } catch {
      // Non-critical — progress display is optional
    }
  }, [assignmentId]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  const completedSteps = progress.filter((p) => p.status === "completed").length;
  const totalSteps = guide.approach_steps.length;
  const progressPercent =
    totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  function getStepStatus(stepNumber: number): AssignmentProgress["status"] {
    const p = progress.find((p) => p.step_number === stepNumber);
    return p?.status ?? "pending";
  }

  async function handleStartStep(stepNumber: number) {
    setLoadingStep(stepNumber);
    try {
      await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId,
          stepNumber,
          status: "in_progress",
        }),
      });
      await fetchProgress();
      onStartStep?.(stepNumber);
    } finally {
      setLoadingStep(null);
    }
  }

  async function handleCompleteStep(stepNumber: number) {
    await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignmentId,
        stepNumber,
        status: "completed",
      }),
    });
    await fetchProgress();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Progress Overview */}
      {totalSteps > 0 && (
        <div className="animate-fade-in-up">
          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] font-medium">
                  Assignment Progress
                </span>
                <span className="text-[12px] text-muted-foreground tabular-nums">
                  {completedSteps}/{totalSteps} steps
                </span>
              </div>
              <Progress value={progressPercent} className="h-2" />
              {completedSteps === totalSteps && totalSteps > 0 && (
                <p className="mt-2 text-[12px] text-emerald-600 font-medium flex items-center gap-1.5">
                  <CheckCircle className="h-3.5 w-3.5" />
                  All steps completed — review your work against the rubric below
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Summary */}
      <div className="animate-fade-in-up">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px]">Assignment Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[14px] leading-relaxed text-foreground/80">
              {guide.summary}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Key Topics */}
      <div
        className="animate-fade-in-up"
        style={{ animationDelay: "80ms" }}
      >
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px]">Key Topics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {guide.key_topics.map((topic, i) => (
                <Badge
                  key={i}
                  variant="secondary"
                  className="rounded-lg px-3 py-1 text-[12px] font-medium"
                >
                  {topic}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Approach Steps */}
      <div
        className="animate-fade-in-up"
        style={{ animationDelay: "160ms" }}
      >
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px]">Step-by-Step Approach</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {guide.approach_steps.map((step) => {
                const status = getStepStatus(step.step);
                const isLoading = loadingStep === step.step;

                return (
                  <div key={step.step} className="flex gap-4">
                    {/* Step indicator */}
                    <div className="flex flex-col items-center">
                      {status === "completed" ? (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white">
                          <CheckCircle className="h-4 w-4" />
                        </div>
                      ) : status === "in_progress" ? (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-primary/20 ring-offset-2">
                          <span className="text-[12px] font-bold">
                            {step.step}
                          </span>
                        </div>
                      ) : (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-muted-foreground/20 text-muted-foreground/50">
                          <Circle className="h-3 w-3" />
                        </div>
                      )}
                    </div>

                    {/* Step content */}
                    <div className="flex-1 pt-0.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p
                            className={`text-[14px] font-semibold leading-snug ${
                              status === "completed"
                                ? "text-muted-foreground line-through"
                                : ""
                            }`}
                          >
                            {step.title}
                          </p>
                          <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                            {step.description}
                          </p>
                        </div>

                        {/* Action buttons */}
                        <div className="shrink-0">
                          {status === "pending" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1.5 rounded-lg text-[12px]"
                              onClick={() => handleStartStep(step.step)}
                              disabled={isLoading}
                            >
                              {isLoading ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Play className="h-3 w-3" />
                              )}
                              Start
                            </Button>
                          )}
                          {status === "in_progress" && (
                            <Button
                              size="sm"
                              className="gap-1.5 rounded-lg text-[12px]"
                              onClick={() => handleCompleteStep(step.step)}
                            >
                              <CheckCircle className="h-3 w-3" />
                              Done
                            </Button>
                          )}
                          {status === "completed" && (
                            <Badge
                              variant="secondary"
                              className="rounded-lg text-[11px] text-emerald-600"
                            >
                              Completed
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Call-outs */}
      {guide.callouts.length > 0 && (
        <div
          className="animate-fade-in-up"
          style={{ animationDelay: "240ms" }}
        >
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-[15px]">Watch Out</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {guide.callouts.map((callout, i) => {
                const config =
                  calloutConfig[
                    callout.type as keyof typeof calloutConfig
                  ] || calloutConfig.info;
                const Icon = config.icon;
                return (
                  <div
                    key={i}
                    className={`flex gap-3 rounded-xl border-l-[3px] ${config.border} ${config.bg} p-3.5`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${config.iconColor}`}
                    />
                    <div>
                      <p className="text-[13px] leading-relaxed">
                        {callout.message}
                      </p>
                      {callout.source && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Source: {callout.source}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Professor Preferences */}
      {guide.professor_preferences.length > 0 && (
        <div
          className="animate-fade-in-up"
          style={{ animationDelay: "320ms" }}
        >
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-[15px]">
                <GraduationCap className="h-4 w-4" />
                Professor Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {guide.professor_preferences.map((pref, i) => (
                <div key={i} className="flex gap-3 text-[13px]">
                  <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <div>
                    <p className="leading-relaxed">{pref.preference}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      From: {pref.source}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
