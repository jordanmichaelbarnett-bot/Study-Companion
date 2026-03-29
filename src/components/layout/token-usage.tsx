"use client";

import { useState, useEffect } from "react";
import { Zap, Clock } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";

interface UsageStats {
  limits: {
    requestsPerMinute: number;
    tokensPerMinute: number;
    requestsPerDay: number;
  };
  usage: {
    requestsThisMinute: number;
    tokensThisMinute: number;
    requestsToday: number;
    tokensToday: number;
  };
  remaining: {
    requestsThisMinute: number;
    tokensThisMinute: number;
    requestsToday: number;
  };
  isRateLimited: boolean;
  resetMs: number;
  resetFormatted: string;
}

export function TokenUsage() {
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [countdown, setCountdown] = useState("");

  // Fetch usage stats every 10 seconds
  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await fetch("/api/ai/usage");
        if (res.ok) {
          const data = await res.json();
          setStats(data);
        }
      } catch {
        // Silently fail — this is a non-critical UI element
      }
    }

    fetchStats();
    const interval = setInterval(fetchStats, 10_000);
    return () => clearInterval(interval);
  }, []);

  // Live countdown when rate limited
  useEffect(() => {
    if (!stats?.isRateLimited || stats.resetMs <= 0) {
      setCountdown("");
      return;
    }

    let remaining = stats.resetMs;

    function tick() {
      remaining -= 1000;
      if (remaining <= 0) {
        setCountdown("");
        return;
      }

      const totalSeconds = Math.ceil(remaining / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      const parts: string[] = [];
      if (hours > 0) parts.push(`${hours}hr`);
      if (minutes > 0) parts.push(`${minutes}min`);
      parts.push(`${seconds}sec`);
      setCountdown(parts.join(" "));
    }

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [stats?.isRateLimited, stats?.resetMs]);

  if (!stats) return null;

  const dailyPercent = Math.round(
    (stats.usage.requestsToday / stats.limits.requestsPerDay) * 100
  );

  const minutePercent = Math.round(
    (stats.usage.requestsThisMinute / stats.limits.requestsPerMinute) * 100
  );

  return (
    <div className="space-y-2">
      {/* Rate limited warning with countdown */}
      {stats.isRateLimited && countdown && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/20 px-3 py-2">
          <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          <div>
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
              Rate limited
            </p>
            <p className="text-[11px] text-amber-600/80 dark:text-amber-500/80 tabular-nums">
              Resets in {countdown}
            </p>
          </div>
        </div>
      )}

      {/* Daily usage bar */}
      <Tooltip>
        <TooltipTrigger className="w-full cursor-default">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Zap className="h-3 w-3 text-muted-foreground/60" />
                <span className="text-[11px] font-medium text-muted-foreground/60">
                  AI Usage
                </span>
              </div>
              <span className="text-[10px] tabular-nums text-muted-foreground/50">
                {stats.usage.requestsToday}/{stats.limits.requestsPerDay}
              </span>
            </div>
            <Progress value={dailyPercent} className="h-1.5" />
          </div>
        </TooltipTrigger>
        <TooltipContent side="right" className="max-w-[240px] space-y-1.5 p-3">
          <p className="text-[12px] font-medium">Gemini API Usage</p>
          <div className="space-y-1 text-[11px] text-muted-foreground">
            <p>
              Minute: {stats.usage.requestsThisMinute}/{stats.limits.requestsPerMinute} requests ({minutePercent}%)
            </p>
            <p>
              Today: {stats.usage.requestsToday}/{stats.limits.requestsPerDay} requests
            </p>
            <p>
              Tokens today: {stats.usage.tokensToday.toLocaleString()}
            </p>
          </div>
          {stats.remaining.requestsToday < 100 && (
            <p className="text-[11px] font-medium text-amber-600">
              Running low — {stats.remaining.requestsToday} requests remaining today
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
