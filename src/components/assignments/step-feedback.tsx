"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, AlertTriangle, Star } from "lucide-react";

interface StepFeedbackProps {
  feedback: string;
  score: number;
  strengths: string[];
  improvements: string[];
}

export function StepFeedback({ feedback, score, strengths, improvements }: StepFeedbackProps) {
  const scoreColor =
    score >= 8 ? "text-emerald-600" :
    score >= 6 ? "text-amber-600" :
    "text-red-600";

  const scoreBg =
    score >= 8 ? "bg-emerald-50 dark:bg-emerald-950/30" :
    score >= 6 ? "bg-amber-50 dark:bg-amber-950/30" :
    "bg-red-50 dark:bg-red-950/30";

  return (
    <Card className="animate-fade-in-up border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-[15px]">
            <Star className="h-4 w-4" />
            Step Review
          </CardTitle>
          <Badge className={`${scoreBg} ${scoreColor} rounded-lg border-0 text-[13px] font-semibold`}>
            {score}/10
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Feedback text */}
        <div className="prose prose-sm max-w-none text-[13px] leading-relaxed">
          <p>{feedback}</p>
        </div>

        {/* Strengths */}
        {strengths.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[12px] font-semibold text-emerald-600">Strengths</p>
            {strengths.map((s, i) => (
              <div key={i} className="flex items-start gap-2 text-[13px]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>{s}</span>
              </div>
            ))}
          </div>
        )}

        {/* Improvements */}
        {improvements.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[12px] font-semibold text-amber-600">To Improve</p>
            {improvements.map((imp, i) => (
              <div key={i} className="flex items-start gap-2 text-[13px]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>{imp}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
