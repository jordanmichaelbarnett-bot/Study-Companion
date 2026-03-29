"use client";

import { useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Upload, FileText, X } from "lucide-react";
import { toast } from "sonner";

interface UploadDropzoneProps {
  unitId: string;
  moduleId: string;
  onUploadComplete?: () => void;
}

export function UploadDropzone({
  unitId,
  moduleId,
  onUploadComplete,
}: UploadDropzoneProps) {
  const [dragOver, setDragOver] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [textContent, setTextContent] = useState("");
  const [uploading, setUploading] = useState(false);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = Array.from(e.dataTransfer.files).filter(
      (f) => f.type === "application/pdf" || f.type === "text/plain"
    );
    setFiles((prev) => [...prev, ...dropped]);
  }, []);

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  async function handleUpload() {
    setUploading(true);
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("unitId", unitId);
        formData.append("moduleId", moduleId);

        await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
      }

      if (textContent.trim()) {
        await fetch("/api/upload/text", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            unitId,
            moduleId,
            content: textContent,
            title: "Pasted text",
          }),
        });
      }

      setFiles([]);
      setTextContent("");
      toast.success("Content uploaded successfully.");
      onUploadComplete?.();
    } catch (err) {
      console.error("Upload error:", err);
      toast.error("Failed to upload content. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      <label
        className={`block cursor-pointer rounded-xl border-2 border-dashed transition-all duration-200 ${
          dragOver
            ? "border-primary/50 bg-primary/5 shadow-sm"
            : "border-border/60 hover:border-border"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          type="file"
          className="sr-only"
          accept=".pdf,.txt,text/plain,application/pdf"
          multiple
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []);
            setFiles((prev) => [...prev, ...selected]);
            e.target.value = "";
          }}
          aria-label="Upload PDF or text files"
        />
        <div className="flex flex-col items-center justify-center py-14">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/8">
            <Upload className="h-5 w-5 text-primary/70" />
          </div>
          <p className="text-[14px] font-medium">
            Drop PDF or text files here
          </p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            or click to browse files
          </p>
        </div>
      </label>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-xl border bg-card px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="text-[13px] font-medium">{file.name}</span>
                <span className="text-[11px] text-muted-foreground">
                  {(file.size / 1024).toFixed(1)}KB
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 rounded-lg"
                onClick={() => removeFile(i)}
                aria-label={`Remove ${file.name}`}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <div>
        <p className="mb-1.5 text-[13px] font-medium">Or paste text content</p>
        <Textarea
          value={textContent}
          onChange={(e) => setTextContent(e.target.value)}
          placeholder="Paste lecture notes, textbook excerpts, etc."
          className="min-h-[120px] rounded-xl text-[14px] placeholder:text-muted-foreground/50"
        />
      </div>

      <Button
        onClick={handleUpload}
        disabled={uploading || (files.length === 0 && !textContent.trim())}
        className="w-full rounded-xl"
      >
        {uploading ? "Uploading..." : "Upload Content"}
      </Button>
    </div>
  );
}
