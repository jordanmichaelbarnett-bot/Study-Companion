"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Video, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface YoutubeUploadProps {
  moduleId: string;
}

export function YoutubeUpload({ moduleId }: YoutubeUploadProps) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setSuccess(false);

    try {
      const res = await fetch("/api/upload/youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleId,
          url: url.trim(),
          title: title.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to fetch transcript");
      }

      const data = await res.json();
      toast.success(`Transcript saved: ${data.title}`);
      setSuccess(true);
      setUrl("");
      setTitle("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to fetch transcript");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-[15px]">
          <Video className="h-4 w-4" />
          YouTube Transcript
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">
              YouTube URL
            </label>
            <Input
              value={url}
              onChange={(e) => { setUrl(e.target.value); setSuccess(false); }}
              placeholder="https://youtube.com/watch?v=..."
              className="rounded-xl text-[14px]"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">
              Title{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Week 3 Tutorial — Beam Analysis"
              className="rounded-xl text-[14px]"
            />
          </div>
          <p className="text-[11px] text-muted-foreground/60">
            Extracts the video transcript and saves it as course content.
            Works with any YouTube video that has captions enabled.
          </p>
          <Button
            type="submit"
            disabled={loading || !url.trim()}
            className="gap-2 rounded-xl"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {success && <CheckCircle2 className="h-4 w-4" />}
            {loading ? "Extracting..." : success ? "Done" : "Extract Transcript"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
