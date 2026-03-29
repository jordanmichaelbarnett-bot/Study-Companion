import { z } from "zod";

/**
 * Server-only environment variables.
 * This module should ONLY be imported in server components, API routes, and server-side code.
 * For client-side code, use process.env.NEXT_PUBLIC_* directly.
 */
const serverEnvSchema = z.object({
  // Required — Gemini is the primary AI provider for the MVP
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),

  // Required — Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required"),

  // Optional — server-side only
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  // Optional — reserved for future use
  ANTHROPIC_API_KEY: z.string().optional(),
});

function validateEnv() {
  const result = serverEnvSchema.safeParse(process.env);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `\n\nEnvironment variable validation failed:\n${formatted}\n\nCheck your .env.local file.\n`
    );
  }
  return result.data;
}

export const env = validateEnv();

export type Env = z.infer<typeof serverEnvSchema>;
