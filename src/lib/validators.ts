import { z } from "zod";

// --- AI Routes ---

export const analyzeAssignmentSchema = z.object({
  assignmentId: z.uuid(),
});

export const chatMessageSchema = z.object({
  sessionId: z.uuid(),
  message: z.string().min(1, "message must not be empty"),
});

// work-zone uses the same shape as chat
export const workZoneChatSchema = chatMessageSchema;

// --- Upload Routes ---

// For upload/route.ts (formData — moduleId validated separately)
export const uploadFileModuleIdSchema = z.object({
  moduleId: z.uuid(),
});

export const uploadTextSchema = z.object({
  moduleId: z.uuid(),
  content: z.string().min(1, "content must not be empty").max(2_000_000, "Content too large. Maximum length is 2,000,000 characters."),
  title: z.string().optional(),
});

// For upload/resource/route.ts (formData fields)
export const uploadResourceSchema = z.object({
  unitId: z.uuid(),
  title: z.string().optional(),
});

// For upload/assignment-brief/route.ts (formData fields)
export const uploadAssignmentBriefSchema = z.object({
  unitId: z.uuid(),
  title: z.string().min(1, "title must not be empty"),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, "dueDate must be a valid date string (YYYY-MM-DD)")
    .optional()
    .nullable(),
  weighting: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val ? parseFloat(val) : null))
    .pipe(
      z
        .number()
        .min(0, "weighting must be between 0 and 100")
        .max(100, "weighting must be between 0 and 100")
        .nullable()
    ),
});

// --- Resources ---

export const detectResourcesSchema = z.object({
  unitId: z.uuid(),
});

export const verifyWebTextbookSchema = z.object({
  url: z.url("url must be a valid URL"),
  unitId: z.uuid(),
  title: z.string().min(1, "title must not be empty"),
  authors: z.string().optional(),
  sections: z.array(z.string()).optional(),
});

export const fetchSectionSchema = z.object({
  url: z.url("url must be a valid URL"),
  resourceId: z.uuid(),
});

// --- Progress ---

export const progressGetSchema = z.object({
  assignmentId: z.uuid(),
});

export const progressPostSchema = z.object({
  assignmentId: z.uuid(),
  stepNumber: z.number().int().min(0),
  status: z.enum(["not_started", "in_progress", "completed"]),
  notes: z.string().optional(),
});
