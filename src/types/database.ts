export type SourceType =
  | "scraped_html"
  | "scraped_textbook"
  | "uploaded_pdf"
  | "uploaded_text"
  | "video_transcript"
  | "screen_recording"
  | "scholar_source";

export interface Unit {
  id: string;
  user_id: string;
  name: string;
  code: string;
  term: string;
  blackboard_url: string | null;
  professor_preferences: { preference: string; source: string }[];
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: string;
  user_id: string;
  unit_id: string;
  title: string;
  position: number;
  blackboard_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Content {
  id: string;
  user_id: string;
  module_id: string;
  title: string;
  body: string;
  source_type: SourceType;
  source_url: string | null;
  token_count: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Assignment {
  id: string;
  user_id: string;
  unit_id: string;
  title: string;
  brief: string;
  file_path: string | null;
  due_date: string | null;
  rubric: Record<string, unknown>[];
  weighting: number | null;
  created_at: string;
  updated_at: string;
}

export interface StudyGuide {
  id: string;
  user_id: string;
  assignment_id: string;
  summary: string;
  key_topics: string[];
  approach_steps: { step: number; title: string; description: string }[];
  callouts: { type: string; message: string; source?: string }[];
  professor_preferences: { preference: string; source: string }[];
  created_at: string;
  updated_at: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  assignment_id: string | null;
  unit_id: string | null;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  user_id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface AssignmentProgress {
  id: string;
  user_id: string;
  assignment_id: string;
  step_number: number;
  status: "pending" | "in_progress" | "completed";
  notes: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Submission {
  id: string;
  user_id: string;
  assignment_id: string;
  content: string;
  review_summary: string | null;
  rubric_scores: { criterion: string; score: number; max: number; comment: string }[];
  overall_score: number | null;
  status: "draft" | "submitted" | "reviewed";
  created_at: string;
  updated_at: string;
}

export interface StepSubmission {
  id: string;
  user_id: string;
  assignment_id: string;
  step_number: number;
  content: string;
  feedback: string | null;
  score: number | null;
  status: "pending" | "reviewed" | "revised";
  created_at: string;
  updated_at: string;
}

export interface UnitResource {
  id: string;
  user_id: string;
  unit_id: string;
  title: string;
  resource_type: string;
  file_path: string | null;
  source_url: string | null;
  body: string | null;
  token_count: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface TextbookTocEntry {
  title: string;
  url: string;
  children?: TextbookTocEntry[];
}

export interface WebTextbookMetadata {
  toc: TextbookTocEntry[];
  accessible: boolean;
  verifiedAt: string;
  contentType?: string;
  cachedSections?: Record<string, { body: string; fetchedAt: string }>;
}
