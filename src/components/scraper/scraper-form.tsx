"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe, Loader2 } from "lucide-react";

interface ScraperFormProps {
  unitId: string;
}

interface LogEntry {
  status: string;
  message: string;
}

export function ScraperForm({ unitId }: ScraperFormProps) {
  const [url, setUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  async function handleStart() {
    if (!url.trim()) return;
    setRunning(true);
    setLogs([]);

    try {
      const res = await fetch("/api/scraper/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId,
          url,
          credentials:
            username && password ? { username, password } : undefined,
        }),
      });

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n").filter((l) => l.startsWith("data: "));

        for (const line of lines) {
          try {
            const data = JSON.parse(line.slice(6));
            setLogs((prev) => [...prev, data]);
          } catch {
            // Skip malformed chunks
          }
        }
      }
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        {
          status: "error",
          message: err instanceof Error ? err.message : "Connection failed",
        },
      ]);
    } finally {
      setRunning(false);
    }
  }

  const statusConfig: Record<
    string,
    { bg: string; text: string }
  > = {
    starting: {
      bg: "bg-sky-50 dark:bg-sky-950/30",
      text: "text-sky-700 dark:text-sky-400",
    },
    login: {
      bg: "bg-violet-50 dark:bg-violet-950/30",
      text: "text-violet-700 dark:text-violet-400",
    },
    navigating: {
      bg: "bg-sky-50 dark:bg-sky-950/30",
      text: "text-sky-700 dark:text-sky-400",
    },
    extracting: {
      bg: "bg-amber-50 dark:bg-amber-950/30",
      text: "text-amber-700 dark:text-amber-400",
    },
    saving: {
      bg: "bg-emerald-50 dark:bg-emerald-950/30",
      text: "text-emerald-700 dark:text-emerald-400",
    },
    info: {
      bg: "bg-muted",
      text: "text-muted-foreground",
    },
    warning: {
      bg: "bg-amber-50 dark:bg-amber-950/30",
      text: "text-amber-700 dark:text-amber-400",
    },
    complete: {
      bg: "bg-emerald-50 dark:bg-emerald-950/30",
      text: "text-emerald-700 dark:text-emerald-400",
    },
    error: {
      bg: "bg-red-50 dark:bg-red-950/30",
      text: "text-red-700 dark:text-red-400",
    },
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-[15px]">
            <Globe className="h-4 w-4" />
            Blackboard Scraper
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Blackboard module URL"
            className="rounded-xl text-[14px]"
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username (optional)"
              className="rounded-xl text-[14px]"
            />
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (optional)"
              className="rounded-xl text-[14px]"
            />
          </div>
          <p className="text-[11px] text-muted-foreground/60">
            Credentials are used for this session only and never stored.
          </p>
          <Button
            onClick={handleStart}
            disabled={running || !url.trim()}
            className="gap-2 rounded-xl"
          >
            {running && <Loader2 className="h-4 w-4 animate-spin" />}
            {running ? "Scraping..." : "Start Scraping"}
          </Button>
        </CardContent>
      </Card>

      {logs.length > 0 && (
        <Card className="animate-fade-in-up">
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px]">Progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {logs.map((log, i) => {
              const config = statusConfig[log.status] || statusConfig.info;
              return (
                <div
                  key={i}
                  className="flex items-start gap-2.5 text-[13px] animate-fade-in"
                  style={{ animationDelay: `${i * 50}ms` }}
                >
                  <Badge
                    className={`${config.bg} ${config.text} rounded-lg border-0 text-[11px]`}
                    variant="secondary"
                  >
                    {log.status}
                  </Badge>
                  <span className="leading-relaxed">{log.message}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
