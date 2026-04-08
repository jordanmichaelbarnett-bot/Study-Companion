"use client";

import { useState, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  FileText,
  Calendar,
  Plus,
  ChevronDown,
  ChevronRight,
  Loader2,
  BookOpen,
  Upload,
  Search,
  ExternalLink,
  Globe,
  CheckCircle2,
  XCircle,
  List,
  Eye,
  Trash2,
  Video,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/auth/auth-provider";
import { UploadDropzone } from "@/components/upload/dropzone";
import { toast } from "sonner";
import type { Module, Assignment, UnitResource } from "@/types/database";

interface UnitDetailTabsProps {
  unitId: string;
  initialModules: (Module & { content: { id: string; title: string; source_type: string }[] })[];
  initialAssignments: Assignment[];
  initialResources: UnitResource[];
}

export function UnitDetailTabs({
  unitId,
  initialModules,
  initialAssignments,
  initialResources,
}: UnitDetailTabsProps) {
  const [modules, setModules] = useState(initialModules);
  const [assignments, setAssignments] = useState(initialAssignments);
  const [resources, setResources] = useState(initialResources);
  const [expandedModule, setExpandedModule] = useState<string | null>(null);

  return (
    <Tabs defaultValue="assignments">
      <TabsList className="h-10 rounded-xl bg-muted/50 p-1">
        <TabsTrigger
          value="assignments"
          className="rounded-lg text-[13px] data-[state=active]:shadow-sm"
        >
          Assignments
        </TabsTrigger>
        <TabsTrigger
          value="modules"
          className="rounded-lg text-[13px] data-[state=active]:shadow-sm"
        >
          Modules
        </TabsTrigger>
        <TabsTrigger
          value="resources"
          className="rounded-lg text-[13px] data-[state=active]:shadow-sm"
        >
          Unit Resources
        </TabsTrigger>
      </TabsList>

      <TabsContent value="assignments" className="mt-4 space-y-3">
        <div className="flex justify-end">
          <CreateAssignmentDialog
            unitId={unitId}
            onCreated={(a) => setAssignments((prev) => [...prev, a])}
          />
        </div>
        {assignments.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-muted-foreground">
            No assignments yet
          </p>
        ) : (
          assignments.map((a, i) => (
            <div
              key={a.id}
              className="animate-fade-in-up"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                <CardHeader className="py-4">
                  <div className="flex items-center justify-between">
                    <Link
                      href={`/units/${unitId}/assignments/${a.id}`}
                      className="min-w-0 flex-1"
                    >
                      <CardTitle className="text-[14px]">{a.title}</CardTitle>
                      <div className="flex items-center gap-4 text-[12px] text-muted-foreground">
                        {a.due_date && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(a.due_date).toLocaleDateString()}
                          </span>
                        )}
                        {a.weighting && <span>{a.weighting}%</span>}
                      </div>
                    </Link>
                    {a.file_path && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="ml-3 shrink-0 gap-1.5 rounded-xl text-[12px]"
                        onClick={(e) => {
                          e.stopPropagation();
                          const supabase = createClient();
                          const { data } = supabase.storage
                            .from("resources")
                            .getPublicUrl(a.file_path!);
                          window.open(data.publicUrl, "_blank");
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View PDF
                      </Button>
                    )}
                  </div>
                </CardHeader>
              </Card>
            </div>
          ))
        )}
      </TabsContent>

      <TabsContent value="modules" className="mt-4 space-y-3">
        <div className="flex justify-end">
          <CreateModuleDialog
            unitId={unitId}
            nextPosition={modules.length}
            onCreated={(m) =>
              setModules((prev) => [...prev, { ...m, content: [] }])
            }
          />
        </div>
        {modules.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-muted-foreground">
            No modules yet. Add a module to start uploading content.
          </p>
        ) : (
          modules.map((mod, i) => {
            const isExpanded = expandedModule === mod.id;
            return (
              <div
                key={mod.id}
                className="animate-fade-in-up"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <Card>
                  <button
                    onClick={() =>
                      setExpandedModule(isExpanded ? null : mod.id)
                    }
                    className="flex w-full items-center justify-between px-5 py-4 text-left"
                  >
                    <div>
                      <p className="text-[14px] font-semibold">{mod.title}</p>
                      <p className="text-[12px] text-muted-foreground">
                        <FileText className="mr-1 inline h-3 w-3" />
                        {mod.content?.length || 0} content items
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </button>

                  {isExpanded && (
                    <CardContent className="border-t pt-4">
                      {/* Existing content */}
                      {mod.content && mod.content.length > 0 && (
                        <div className="mb-4 space-y-2">
                          <p className="text-[12px] font-medium text-muted-foreground">
                            Content
                          </p>
                          {mod.content.map((c) => (
                            <div
                              key={c.id}
                              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] ${
                                c.source_type === "video_transcript"
                                  ? "bg-violet-50 dark:bg-violet-950/20"
                                  : "bg-muted/50"
                              }`}
                            >
                              {c.source_type === "video_transcript" ? (
                                <Video className="h-3.5 w-3.5 text-violet-500" />
                              ) : (
                                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                              <span>{c.title}</span>
                              <Badge
                                variant="secondary"
                                className={`ml-auto text-[10px] ${
                                  c.source_type === "video_transcript"
                                    ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400"
                                    : ""
                                }`}
                              >
                                {c.source_type.replace("_", " ")}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Upload area */}
                      <UploadDropzone
                        unitId={unitId}
                        moduleId={mod.id}
                        onUploadComplete={() => {
                          refreshModuleContent(mod.id).then((content) => {
                            setModules((prev) =>
                              prev.map((m) =>
                                m.id === mod.id ? { ...m, content } : m
                              )
                            );
                          });
                        }}
                      />

                      {/* YouTube transcript */}
                      <InlineYoutubeInput
                        moduleId={mod.id}
                        onAdded={() => {
                          refreshModuleContent(mod.id).then((content) => {
                            setModules((prev) =>
                              prev.map((m) =>
                                m.id === mod.id ? { ...m, content } : m
                              )
                            );
                          });
                        }}
                      />
                    </CardContent>
                  )}
                </Card>
              </div>
            );
          })
        )}
      </TabsContent>

      <TabsContent value="resources" className="mt-4 space-y-4">
        <ResourcesTab
          unitId={unitId}
          resources={resources}
          onResourceAdded={(r) => setResources((prev) => [r, ...prev])}
          onResourceDeleted={(id) => setResources((prev) => prev.filter((x) => x.id !== id))}
        />
      </TabsContent>
    </Tabs>
  );
}

/* --- Resources Tab --- */

interface DetectedBook {
  title: string;
  authors: string;
  sections: string[];
  searchQuery: string;
  url: string;
}

interface TocEntry {
  title: string;
  url: string;
  children?: TocEntry[];
}

function ResourcesTab({
  unitId,
  resources,
  onResourceAdded,
  onResourceDeleted,
}: {
  unitId: string;
  resources: UnitResource[];
  onResourceAdded: (r: UnitResource) => void;
  onResourceDeleted: (id: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [detectedBooks, setDetectedBooks] = useState<DetectedBook[]>([]);
  const [verifying, setVerifying] = useState<string | null>(null); // URL being verified
  const [expandedToc, setExpandedToc] = useState<string | null>(null); // resource ID
  const [fetchingSection, setFetchingSection] = useState<string | null>(null); // section URL
  const [sectionPreview, setSectionPreview] = useState<{ url: string; content: string } | null>(null);
  const [showAddWebTextbook, setShowAddWebTextbook] = useState(false);
  const [webTextbookUrl, setWebTextbookUrl] = useState("");
  const [webTextbookTitle, setWebTextbookTitle] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();

  const handleUpload = useCallback(
    async (file: File) => {
      setUploading(true);
      const sizeMB = (file.size / 1024 / 1024).toFixed(1);
      const title = file.name.replace(/\.pdf$/i, "");

      try {
        const DIRECT_UPLOAD_THRESHOLD = 10 * 1024 * 1024; // 10MB

        if (file.size > DIRECT_UPLOAD_THRESHOLD) {
          // Large file: upload directly from browser to Supabase Storage
          toast.info(`Uploading "${file.name}" (${sizeMB}MB) directly to storage...`);

          const filePath = `${unitId}/${Date.now()}-${file.name}`;
          const { error: storageError } = await supabase.storage
            .from("resources")
            .upload(filePath, file, {
              contentType: file.type,
              upsert: false,
            });

          if (storageError) {
            toast.error(`Storage upload failed: ${storageError.message}`);
            return;
          }

          // Register in database via lightweight API call
          const res = await fetch("/api/upload/resource", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ unitId, title, filePath, fileSize: file.size }),
          });

          const data = await res.json();
          if (res.ok) {
            onResourceAdded(data);
            toast.success(`"${file.name}" (${sizeMB}MB) uploaded successfully`);
          } else {
            toast.error(`Failed to register resource: ${data.error || "Unknown error"}`);
          }
        } else {
          // Small file: upload through the API route
          toast.info(`Uploading "${file.name}"...`);
          const formData = new FormData();
          formData.append("file", file);
          formData.append("unitId", unitId);
          formData.append("title", title);

          const res = await fetch("/api/upload/resource", {
            method: "POST",
            body: formData,
          });

          let data;
          try {
            data = await res.json();
          } catch {
            toast.error("Upload failed: server error. Try again.");
            return;
          }

          if (res.ok) {
            onResourceAdded(data);
            toast.success(`"${file.name}" uploaded successfully`);
          } else {
            toast.error(`Upload failed: ${data.error || "Unknown error"}`);
          }
        }
      } catch (err) {
        toast.error(`Upload failed: ${err instanceof Error ? err.message : "Network error"}`);
      } finally {
        setUploading(false);
      }
    },
    [unitId, supabase, onResourceAdded]
  );

  async function handleDetect() {
    setDetecting(true);
    try {
      const res = await fetch("/api/resources/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitId }),
      });
      if (res.ok) {
        const data = await res.json();
        setDetectedBooks(data.textbooks || []);
      }
    } finally {
      setDetecting(false);
    }
  }

  async function handleAddWebTextbook() {
    if (!webTextbookUrl.trim() || !webTextbookTitle.trim()) return;
    await handleVerifyWebTextbook({
      url: webTextbookUrl.trim(),
      title: webTextbookTitle.trim(),
      authors: "",
      sections: [],
      searchQuery: "",
    });
    setWebTextbookUrl("");
    setWebTextbookTitle("");
    setShowAddWebTextbook(false);
  }

  async function handleVerifyWebTextbook(book: DetectedBook) {
    if (!book.url) return;
    setVerifying(book.url);
    try {
      const res = await fetch("/api/resources/verify-web-textbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: book.url,
          unitId,
          title: book.title,
          authors: book.authors,
          sections: book.sections,
        }),
      });
      const data = await res.json();
      if (data.resource) {
        onResourceAdded(data.resource);
        setDetectedBooks((prev) =>
          prev.filter((b) => b.url !== book.url)
        );
        toast.success(`"${book.title}" verified and indexed (${data.tocCount || 0} chapters found)`);
      } else if (data.error) {
        toast.error(`Could not verify: ${data.error}`);
      } else if (!data.accessible) {
        toast.error(`Not accessible: ${data.reason || "Content is behind a paywall or login"}`);
      }
    } finally {
      setVerifying(null);
    }
  }

  async function handleFetchSection(resourceId: string, sectionUrl: string) {
    setFetchingSection(sectionUrl);
    try {
      const res = await fetch("/api/resources/fetch-section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sectionUrl, resourceId }),
      });
      if (res.ok) {
        const data = await res.json();
        setSectionPreview({ url: sectionUrl, content: data.content });
      }
    } finally {
      setFetchingSection(null);
    }
  }

  function getPublicUrl(filePath: string) {
    const { data } = supabase.storage.from("resources").getPublicUrl(filePath);
    return data.publicUrl;
  }

  function getToc(resource: UnitResource): TocEntry[] {
    const meta = resource.metadata as Record<string, unknown>;
    return (meta?.toc as TocEntry[]) || [];
  }

  function getCachedSections(resource: UnitResource): Record<string, { body: string; fetchedAt: string }> {
    const meta = resource.metadata as Record<string, unknown>;
    return (meta?.cachedSections as Record<string, { body: string; fetchedAt: string }>) || {};
  }

  return (
    <>
      {/* Actions */}
      <div className="flex items-center gap-2 justify-end flex-wrap">
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 rounded-xl text-[13px]"
          onClick={handleDetect}
          disabled={detecting}
        >
          {detecting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          Detect Textbooks
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 rounded-xl text-[13px]"
          onClick={() => setShowAddWebTextbook(true)}
        >
          <Globe className="h-3.5 w-3.5" />
          Add Web Textbook
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 rounded-xl text-[13px]"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          Upload Textbook PDF
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUpload(file);
            e.target.value = "";
          }}
        />
      </div>

      {/* Add Web Textbook dialog */}
      {showAddWebTextbook && (
        <Card className="animate-fade-in-up border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-[14px]">
              <Globe className="h-4 w-4 text-blue-500" />
              Add Web Textbook
            </CardTitle>
            <p className="text-[12px] text-muted-foreground">
              Paste the URL of an online textbook. The system will verify accessibility and extract the table of contents.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <label htmlFor="web-textbook-title" className="mb-1.5 block text-[13px] font-medium">
                Title
              </label>
              <Input
                id="web-textbook-title"
                value={webTextbookTitle}
                onChange={(e) => setWebTextbookTitle(e.target.value)}
                placeholder="e.g. Engineering Mathematics 8th Edition"
                className="rounded-xl text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="web-textbook-url" className="mb-1.5 block text-[13px] font-medium">
                URL
              </label>
              <Input
                id="web-textbook-url"
                value={webTextbookUrl}
                onChange={(e) => setWebTextbookUrl(e.target.value)}
                placeholder="https://..."
                className="rounded-xl text-[14px]"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddWebTextbook();
                  }
                }}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className="rounded-xl text-[13px]"
                onClick={() => {
                  setShowAddWebTextbook(false);
                  setWebTextbookUrl("");
                  setWebTextbookTitle("");
                }}
              >
                Cancel
              </Button>
              <Button
                className="gap-1.5 rounded-xl text-[13px]"
                onClick={handleAddWebTextbook}
                disabled={!webTextbookUrl.trim() || !webTextbookTitle.trim() || !!verifying}
              >
                {verifying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Globe className="h-3.5 w-3.5" />
                )}
                Verify & Index
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detected textbooks */}
      {detectedBooks.length > 0 && (
        <Card className="animate-fade-in-up">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[14px]">
              <Search className="h-4 w-4 text-primary" />
              Detected Textbook References
            </CardTitle>
            <p className="text-[12px] text-muted-foreground">
              Found in your module content. Verify web textbooks, upload PDFs, or search for open-access versions.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {detectedBooks.map((book, i) => (
              <div
                key={i}
                className="rounded-lg border bg-muted/30 px-4 py-3 animate-fade-in-up"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold">{book.title}</p>
                    {book.authors && (
                      <p className="text-[12px] text-muted-foreground">
                        {book.authors}
                      </p>
                    )}
                    {book.url && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-primary/80">
                        <Globe className="h-3 w-3" />
                        Web-based textbook detected
                      </p>
                    )}
                    {book.sections.length > 0 && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Sections referenced:{" "}
                        {book.sections.map((s, j) => (
                          <Badge
                            key={j}
                            variant="secondary"
                            className="mr-1 text-[10px]"
                          >
                            {s}
                          </Badge>
                        ))}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    {book.url && (
                      <Button
                        variant="default"
                        size="sm"
                        className="h-7 gap-1 rounded-lg text-[11px]"
                        onClick={() => handleVerifyWebTextbook(book)}
                        disabled={verifying === book.url}
                      >
                        {verifying === book.url ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Globe className="h-3 w-3" />
                        )}
                        Verify & Index
                      </Button>
                    )}
                    <div className="flex gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 rounded-lg text-[11px]"
                        onClick={() => {
                          window.open(
                            `https://scholar.google.com/scholar?q=${encodeURIComponent(book.searchQuery)}`,
                            "_blank"
                          );
                        }}
                      >
                        <ExternalLink className="h-3 w-3" />
                        Scholar
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 rounded-lg text-[11px]"
                        onClick={() => {
                          window.open(
                            `https://openlibrary.org/search?q=${encodeURIComponent(book.title)}`,
                            "_blank"
                          );
                        }}
                      >
                        <ExternalLink className="h-3 w-3" />
                        OpenLibrary
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Resources list */}
      {resources.length === 0 && detectedBooks.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center py-12">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/8">
              <BookOpen className="h-6 w-6 text-primary/70" />
            </div>
            <p className="text-[14px] font-medium">No resources yet</p>
            <p className="mt-1 max-w-[320px] text-center text-[13px] text-muted-foreground">
              Upload textbook PDFs or click &ldquo;Detect Textbooks&rdquo; to scan your
              module content for referenced books.
            </p>
          </CardContent>
        </Card>
      ) : (
        resources.map((r, i) => {
          const isWebTextbook = r.resource_type === "web_textbook";
          const toc = isWebTextbook ? getToc(r) : [];
          const cachedSections = isWebTextbook ? getCachedSections(r) : {};
          const cachedCount = Object.keys(cachedSections).length;
          const isExpanded = expandedToc === r.id;

          return (
            <Card
              key={r.id}
              className="animate-fade-in-up transition-all duration-200 hover:shadow-md"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <CardHeader className="py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${isWebTextbook ? "bg-blue-500/10" : "bg-primary/8"}`}>
                      {isWebTextbook ? (
                        <Globe className="h-4 w-4 text-blue-500" />
                      ) : (
                        <BookOpen className="h-4 w-4 text-primary/70" />
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-[14px]">{r.title}</CardTitle>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge
                          variant="secondary"
                          className={`text-[10px] ${isWebTextbook ? "bg-blue-500/10 text-blue-600" : ""}`}
                        >
                          {isWebTextbook ? "web textbook" : r.resource_type}
                        </Badge>
                        {isWebTextbook && toc.length > 0 && (
                          <span className="text-[11px] text-muted-foreground">
                            {toc.length} chapters
                            {cachedCount > 0 && ` · ${cachedCount} cached`}
                          </span>
                        )}
                        {!isWebTextbook && r.token_count > 0 && (
                          <span className="text-[11px] text-muted-foreground">
                            ~{Math.round(r.token_count / 1000)}k tokens
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {isWebTextbook && toc.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 rounded-xl text-[12px]"
                        onClick={() => setExpandedToc(isExpanded ? null : r.id)}
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <List className="h-3.5 w-3.5" />
                        )}
                        {isExpanded ? "Hide TOC" : "Browse TOC"}
                      </Button>
                    )}
                    {isWebTextbook && r.source_url && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 rounded-xl text-[12px]"
                        onClick={() => window.open(r.source_url!, "_blank")}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open
                      </Button>
                    )}
                    {r.file_path && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 rounded-xl text-[12px]"
                        onClick={() => {
                          window.open(getPublicUrl(r.file_path!), "_blank");
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View PDF
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 rounded-xl text-[12px] text-muted-foreground hover:text-destructive"
                      onClick={async () => {
                        const supabase = createClient();
                        const { error } = await supabase
                          .from("unit_resources")
                          .delete()
                          .eq("id", r.id);
                        if (error) {
                          toast.error("Failed to delete resource");
                        } else {
                          onResourceDeleted(r.id);
                          toast.success("Resource deleted");
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              {/* TOC Tree for web textbooks */}
              {isExpanded && toc.length > 0 && (
                <CardContent className="border-t pt-4">
                  <p className="mb-3 text-[12px] font-medium text-muted-foreground">
                    Table of Contents — click a section to fetch its content for the AI tutor
                  </p>
                  <div className="space-y-1">
                    {toc.map((entry, j) => (
                      <TocEntryRow
                        key={j}
                        entry={entry}
                        depth={0}
                        resourceId={r.id}
                        cachedSections={cachedSections}
                        fetchingSection={fetchingSection}
                        sectionPreview={sectionPreview}
                        onFetch={handleFetchSection}
                        onPreview={setSectionPreview}
                      />
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          );
        })
      )}

      {/* Section preview modal */}
      {sectionPreview && (
        <Card className="animate-fade-in-up border-blue-200">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-[14px]">
                <Eye className="h-4 w-4 text-blue-500" />
                Section Preview
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 rounded-lg text-[11px]"
                onClick={() => setSectionPreview(null)}
              >
                Close
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="max-h-[400px] overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-4 text-[12px] leading-relaxed">
              {sectionPreview.content.slice(0, 3000)}
              {sectionPreview.content.length > 3000 && "\n\n... [truncated for preview]"}
            </pre>
          </CardContent>
        </Card>
      )}
    </>
  );
}

/** Recursive TOC entry row with fetch/cache indicators */
function TocEntryRow({
  entry,
  depth,
  resourceId,
  cachedSections,
  fetchingSection,
  sectionPreview,
  onFetch,
  onPreview,
}: {
  entry: TocEntry;
  depth: number;
  resourceId: string;
  cachedSections: Record<string, { body: string; fetchedAt: string }>;
  fetchingSection: string | null;
  sectionPreview: { url: string; content: string } | null;
  onFetch: (resourceId: string, url: string) => void;
  onPreview: (preview: { url: string; content: string } | null) => void;
}) {
  const isCached = !!cachedSections[entry.url];
  const isFetching = fetchingSection === entry.url;
  const isPreviewing = sectionPreview?.url === entry.url;

  return (
    <>
      <div
        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-muted/50 transition-colors ${isPreviewing ? "bg-blue-50 ring-1 ring-blue-200" : ""}`}
        style={{ paddingLeft: `${depth * 20 + 8}px` }}
      >
        {isCached ? (
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-green-500" />
        ) : (
          <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-muted-foreground/30" />
        )}
        <span className="flex-1 truncate">{entry.title}</span>
        <div className="flex shrink-0 gap-1">
          {isCached && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 gap-1 rounded text-[10px] text-muted-foreground hover:text-foreground"
              onClick={() => onPreview({ url: entry.url, content: cachedSections[entry.url].body })}
            >
              <Eye className="h-3 w-3" />
              Preview
            </Button>
          )}
          <Button
            variant={isCached ? "ghost" : "outline"}
            size="sm"
            className={`h-6 gap-1 rounded text-[10px] ${isCached ? "text-muted-foreground" : ""}`}
            onClick={() => onFetch(resourceId, entry.url)}
            disabled={isFetching}
          >
            {isFetching ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : isCached ? (
              "Refresh"
            ) : (
              "Fetch"
            )}
          </Button>
        </div>
      </div>
      {entry.children?.map((child, i) => (
        <TocEntryRow
          key={i}
          entry={child}
          depth={depth + 1}
          resourceId={resourceId}
          cachedSections={cachedSections}
          fetchingSection={fetchingSection}
          sectionPreview={sectionPreview}
          onFetch={onFetch}
          onPreview={onPreview}
        />
      ))}
    </>
  );
}

/* --- Helpers --- */

async function refreshModuleContent(moduleId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("content")
    .select("id, title, source_type")
    .eq("module_id", moduleId)
    .order("created_at");
  return data || [];
}

/* --- Dialogs --- */

function CreateModuleDialog({
  unitId,
  nextPosition,
  onCreated,
}: {
  unitId: string;
  nextPosition: number;
  onCreated: (m: Module) => void;
}) {
  const { userId } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleCreate() {
    if (!title.trim()) return;
    setSaving(true);

    const supabase = createClient();
    const { data, error } = await supabase
      .from("modules")
      .insert({
        unit_id: unitId,
        title: title.trim(),
        position: nextPosition,
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to create module:", error);
      toast.error(`Failed to create module: ${error.message}`);
    } else if (data) {
      onCreated(data);
      setTitle("");
      setOpen(false);
    }
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" size="sm" className="gap-1.5 rounded-xl text-[13px]" />}
      >
        <Plus className="h-3.5 w-3.5" />
        Add Module
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[15px]">New Module</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">
              Title
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Module 1: Introduction to Surveying"
              className="rounded-xl text-[14px]"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreate();
                }
              }}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={saving || !title.trim()}
              className="rounded-xl"
            >
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreateAssignmentDialog({
  unitId,
  onCreated,
}: {
  unitId: string;
  onCreated: (a: Assignment) => void;
}) {
  const { userId } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [weighting, setWeighting] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const hasContent = pdfFile || brief.trim();

  async function handleCreate() {
    if (!title.trim() || !hasContent) return;
    setSaving(true);

    try {
      if (pdfFile) {
        // Upload PDF — API extracts text and creates assignment
        const formData = new FormData();
        formData.append("file", pdfFile);
        formData.append("unitId", unitId);
        formData.append("title", title.trim());
        if (dueDate) formData.append("dueDate", dueDate);
        if (weighting) formData.append("weighting", weighting);

        const res = await fetch("/api/upload/assignment-brief", {
          method: "POST",
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          onCreated(data);
          resetForm();
        }
      } else {
        // Text-only brief
        const supabase = createClient();
        const { data, error } = await supabase
          .from("assignments")
          .insert({
            unit_id: unitId,
            title: title.trim(),
            brief: brief.trim(),
            due_date: dueDate || null,
            weighting: weighting ? parseFloat(weighting) : null,
          })
          .select()
          .single();

        if (error) {
          console.error("Failed to create assignment:", error);
          toast.error("Failed to create assignment. Please try again.");
        } else if (data) {
          onCreated(data);
          resetForm();
        }
      }
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setTitle("");
    setBrief("");
    setDueDate("");
    setWeighting("");
    setPdfFile(null);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" size="sm" className="gap-1.5 rounded-xl text-[13px]" />}
      >
        <Plus className="h-3.5 w-3.5" />
        Add Assignment
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[15px]">New Assignment</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">
              Title
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Assignment 1: Site Analysis Report"
              className="rounded-xl text-[14px]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[13px] font-medium">
              Assignment Brief
            </label>
            {pdfFile ? (
              <div className="flex items-center gap-3 rounded-xl border bg-muted/30 px-4 py-3">
                <FileText className="h-5 w-5 text-primary/70 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">
                    {pdfFile.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {(pdfFile.size / 1024).toFixed(0)} KB — text will be
                    extracted automatically
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 rounded-lg text-[11px] text-muted-foreground hover:text-foreground"
                  onClick={() => setPdfFile(null)}
                >
                  Remove
                </Button>
              </div>
            ) : (
              <>
                <Textarea
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Paste the full assignment instructions here..."
                  className="min-h-[140px] rounded-xl text-[14px]"
                />
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-[11px] text-muted-foreground">or</span>
                  <div className="h-px flex-1 bg-border" />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2 w-full gap-2 rounded-xl text-[13px]"
                  onClick={() => pdfInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Assignment PDF
                </Button>
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setPdfFile(file);
                      setBrief("");
                    }
                    e.target.value = "";
                  }}
                />
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">
                Due Date
              </label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-xl text-[14px]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium">
                Weighting %
              </label>
              <Input
                type="number"
                value={weighting}
                onChange={(e) => setWeighting(e.target.value)}
                placeholder="e.g. 30"
                className="rounded-xl text-[14px]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                resetForm();
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={saving || !title.trim() || !hasContent}
              className="rounded-xl"
            >
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {saving && pdfFile ? "Uploading..." : saving ? "Creating..." : "Create"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* --- Inline YouTube Input (shown inside module expanded view) --- */

function InlineYoutubeInput({
  moduleId,
  onAdded,
}: {
  moduleId: string;
  onAdded: () => void;
}) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleAdd() {
    if (!url.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/upload/youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId, url: url.trim() }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast.success("Video transcript added & summarized");
      setUrl("");
      onAdded();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add video");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-3 flex items-center gap-2">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10">
        <Video className="h-3.5 w-3.5 text-violet-500" />
      </div>
      <Input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        placeholder="Paste YouTube URL to add video transcript..."
        className="h-9 rounded-xl text-[13px]"
        disabled={loading}
      />
      <Button
        size="sm"
        onClick={handleAdd}
        disabled={loading || !url.trim()}
        className="h-9 shrink-0 rounded-xl text-[12px]"
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add"}
      </Button>
    </div>
  );
}
