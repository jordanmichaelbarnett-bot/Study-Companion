# Study Companion — CLAUDE.md

## Project Overview

A Next.js application that helps a 1st-year civil engineering student (Associates degree, Southern Cross University, Australia) reduce study time by ingesting all course content and guiding the student through assignments with expert-level tutoring. The app performs a "backwards pass" on assignments: it analyzes the assignment brief against all available course material, then guides the student through producing the assignment — the student learns by doing, with the AI tutor acting as an expert professor standing behind them.

## Critical Rules

### 1. VERIFY ALL DEPENDENCIES AND APIs ARE CURRENT

**Before writing ANY code that imports a library or uses an API:**
- Use the `context7` plugin to pull the CURRENT documentation for that library
- Check npm for the latest stable version: `npm view <package> version`
- DO NOT rely on training data for API signatures, function names, or configuration patterns — they may be outdated or deprecated
- If a library has had a major version bump (e.g., Tailwind 3→4, Next.js 15→16), its API may have changed completely

**Verified current versions (as of 2026-03-28):**

| Package | Version | Notes |
|---------|---------|-------|
| Next.js | 16.2.1 | App Router, NOT Pages Router |
| @supabase/supabase-js | 2.100.1 | Supabase JS client |
| @supabase/ssr | 0.9.0 | Server-side Supabase for Next.js |
| @google/genai | 1.47.0 | Gemini API client (primary AI provider) |
| @anthropic-ai/sdk | 0.80.0 | Reserved for future use |
| Playwright | 1.58.2 | Uses Chrome for Testing, not Chromium |
| Tailwind CSS | 4.2.2 | CSS-native config (`@import "tailwindcss"`), NO tailwind.config.js |
| shadcn CLI | 4.1.1 | Package is `shadcn` (NOT `shadcn-ui`). Install: `npx shadcn@latest init` |
| pdf-parse | — | Check at install time |
| zod | 4.3.6 | Schema validation (v4 API — uses `z.url()` not `z.string().url()`) |

**When in doubt, run:**
```bash
npm view <package> version
```

### 2. CONTENT INGESTION STRATEGY (Tiered Fallbacks)

Content enters the system through multiple channels, in order of preference:

**Tier 1: Automatic scraping (Playwright + Firecrawl)**
- Blackboard module pages, assignment briefs
- Public web content linked from modules
- Use the `playwright` plugin for browser automation
- Use the `firecrawl` plugin for clean web-to-markdown conversion

**Tier 2: Screen recording fallback**
- If Blackboard blocks automated scraping (CAPTCHA, MFA, anti-bot), the app provides a **screen recording mode**
- User clicks "Record", scrolls through content at a steady pace
- App captures frames, OCRs/transcribes the content into structured text
- This is a "user-driven manual scrape" — the user does the navigation, the app does the extraction

**Tier 3: Manual upload**
- PDF drag/drop, text paste
- For DRM-protected textbooks that can't be scraped or screen-recorded

**Tier 4: Alternative sources for textbooks**
- When textbooks are DRM-blocked, search Google Scholar and open-access repositories for the same or equivalent textbook editions
- Many textbooks have freely accessible older editions or preprints
- Use the `firecrawl` plugin to scrape accessible versions

**Tier 5: Video content**
- Weekly tutorial videos uploaded by the professor
- Use the `youtube-transcript` MCP server for YouTube-hosted videos
- For non-YouTube video platforms: extract audio → transcribe
- Process videos as they're uploaded each week (background processing)
- Video transcripts are valuable because professors express preferences for how they want assignments done

### 3. AI TUTOR PHILOSOPHY — "Backwards Pass"

The AI tutor's role is NOT to do the assignment. The AI tutor's role is:

1. **Analyze**: Ingest all modules, textbooks, scholarly resources, video transcripts, and the assignment brief
2. **Reverse-engineer**: Determine what the ideal assignment submission looks like based on all available information
3. **Guide**: Present the student with a structured path to produce that ideal submission through interactive prompts

**The student sits down on day one and the AI tutor acts as an expert professor standing behind them:**
- The AI tutor leads the horse (student) to water; the student decides how much to drink
- The quality of the assignment depends on how much the student engages with the tutor's suggestions
- The AI tutor gives tips, call-outs, points to case studies, surfaces relevant module content
- The AI tutor does NOT write assignment content — it guides the student to produce it themselves

**"Call-outs" system:**
- The AI tutor proactively warns about common mistakes and edge cases
- Example: If converting cm² to km², the tutor reminds the student to convert each linear dimension first, THEN multiply — not convert the final area value
- Call-outs build the learning experience by catching errors before they happen
- Source call-outs from: module content, textbook warnings, professor preferences (from video transcripts), common engineering mistakes

**Professor preference detection:**
- Extract preferences from video transcripts (how the professor likes things formatted, what they emphasize)
- Weight these preferences when guiding assignment structure
- Flag when professor preferences conflict with textbook approaches

### 4. ASSIGNMENT WORKFLOW

When the student opens an assignment, the flow is:

```
1. AI tutor presents a plain-language brief of what's being asked
2. AI tutor shows the "backwards pass" — what a strong submission covers
3. AI tutor breaks the assignment into guided steps
4. For each step:
   a. AI tutor explains what's needed
   b. AI tutor surfaces relevant module content, textbook sections, case studies
   c. AI tutor provides "call-outs" for common pitfalls
   d. Student works through the step
   e. Student can ask the AI tutor questions at any point
   f. AI tutor reviews student's work and offers corrections/improvements
5. At the end, AI tutor provides a checklist review against the marking criteria
```

### 5. WEEKLY VIDEO PROCESSING

- When a new tutorial video URL is added, process it in the background
- Extract transcript using the youtube-transcript MCP or audio transcription
- Analyze for professor preferences, emphasis points, assignment hints
- Store as Content with sourceType "video_transcript"
- Surface relevant video insights in the assignment guidance

## Tech Stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 (App Router) |
| Database | Supabase (PostgreSQL) |
| AI | Gemini API via @google/genai (primary); @anthropic-ai/sdk reserved for future use |
| Browser automation | Playwright 1.58 |
| PDF parsing | pdf-parse |
| HTML parsing | cheerio |
| UI | Tailwind CSS 4 + shadcn |
| Validation | zod |
| Video transcripts | youtube-transcript MCP |
| Web scraping | firecrawl plugin |

## Installed Plugins & MCP Servers

**Official Anthropic marketplace plugins:**
- `context7` — Pull current library documentation (USE THIS before coding with any library)
- `playwright` — Browser automation, screenshots, form filling
- `firecrawl` — Web scraping to clean markdown, site crawling
- `frontend-design` — Production-quality UI components
- `typescript-lsp` — TypeScript/JS language server for code intelligence

**MCP servers (.mcp.json):**
- `youtube-transcript` — Extract transcripts from YouTube videos

## Project Structure

```
study-companion/
├── supabase/
│   └── migrations/         # SQL migration files
├── src/
│   ├── app/
│   │   ├── dashboard/page.tsx
│   │   ├── units/[unitId]/page.tsx
│   │   ├── units/[unitId]/assignments/[assignmentId]/page.tsx
│   │   ├── scraper/page.tsx
│   │   ├── upload/page.tsx
│   │   ├── chat/page.tsx
│   │   └── api/
│   │       ├── scraper/start/route.ts
│   │       ├── ai/analyze/route.ts
│   │       └── ai/chat/route.ts
│   ├── components/
│   │   ├── ui/                    # shadcn primitives
│   │   ├── layout/                # sidebar, header
│   │   ├── scraper/               # form, progress, screen-record
│   │   ├── upload/                # dropzone, text paste
│   │   ├── assignments/           # study guide, call-outs
│   │   └── chat/                  # chat interface
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts          # Browser Supabase client
│   │   │   ├── server.ts          # Server Supabase client
│   │   │   └── middleware.ts      # Auth middleware helper
│   │   ├── env.ts                 # Zod-validated environment variables
│   │   ├── gemini.ts              # Google GenAI SDK singleton (primary AI)
│   │   ├── claude.ts              # Anthropic SDK singleton (reserved for future use)
│   │   ├── scraper/               # Blackboard automation
│   │   ├── parsers/               # HTML, PDF, video transcript
│   │   └── ai/
│   │       ├── prompts.ts         # System prompts
│   │       ├── analyze-assignment.ts
│   │       ├── chat-with-context.ts
│   │       └── context-builder.ts
│   └── types/
│       └── database.ts            # Supabase generated types
├── .mcp.json
├── CLAUDE.md                      # This file
└── .env.local                     # GEMINI_API_KEY + Supabase keys (+ optional ANTHROPIC_API_KEY)
```

## Database Tables

All tables live in Supabase (PostgreSQL):

- **units** — course unit (name, code, term, blackboard_url)
- **modules** — belongs to unit, position-ordered
- **content** — extracted text + source metadata + token count. source_type: "scraped_html" | "scraped_textbook" | "uploaded_pdf" | "uploaded_text" | "video_transcript" | "screen_recording" | "scholar_source"
- **assignments** — belongs to unit, brief text + due date + rubric
- **study_guides** — AI-generated backwards-pass analysis (summary, key topics, approach steps, call-outs, professor preferences)
- **chat_sessions** / **chat_messages** — persistent chat history

## Key Architecture Decisions

1. **Direct context injection, NOT RAG.** Unit content (~200-500K tokens) fits in Gemini's large context window. Better cross-referencing, simpler architecture.
2. **Credentials never stored.** Blackboard creds held in React state only, used for one session, then discarded.
3. **API routes for streaming operations.** Scraper progress, AI analysis, and chat all use SSE via ReadableStream. AI calls go through Gemini API.
4. **Screen recording as scraping fallback.** If Blackboard blocks automation, user scrolls through content while app records and transcribes.
5. **Tailwind 4 uses CSS-native config.** No `tailwind.config.js` — use `@import "tailwindcss"` in CSS and `@theme` blocks for customization.
6. **Supabase for persistence.** PostgreSQL via Supabase — use `@supabase/ssr` for server components, `@supabase/supabase-js` for client components.

## Commands

```bash
# Dev server
npm run dev          # Runs on localhost:3000

# Database
npx supabase start   # Local Supabase (Docker)
npx supabase db push # Push migrations
npx supabase gen types typescript --local > src/types/database.ts

# UI components
npx shadcn@latest add <component>  # Add shadcn components

# Type checking
npx tsc --noEmit
```

## Environment Variables

```
GEMINI_API_KEY=...                 # Required — primary AI provider
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co  # Required
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...               # Required
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Optional — server-side only
ANTHROPIC_API_KEY=sk-ant-...       # Optional — reserved for future use
```

All required env vars are validated at import time via `src/lib/env.ts` (Zod v4).
No Blackboard credentials in .env. No other secrets.
