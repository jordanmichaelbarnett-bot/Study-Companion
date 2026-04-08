import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Next.js Middleware
 *
 * Handles:
 * - Supabase auth session refresh + redirect
 * - Rate limiting headers for AI endpoints
 */

// Simple in-memory rate limit tracker for AI endpoints
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const AI_RATE_LIMIT = 20; // requests per minute
const RATE_WINDOW_MS = 60 * 1000;

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    const resetAt = now + RATE_WINDOW_MS;
    rateLimitMap.set(ip, { count: 1, resetAt });
    return { allowed: true, remaining: AI_RATE_LIMIT - 1, resetAt };
  }

  entry.count++;
  const remaining = Math.max(0, AI_RATE_LIMIT - entry.count);
  return {
    allowed: entry.count <= AI_RATE_LIMIT,
    remaining,
    resetAt: entry.resetAt,
  };
}

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitMap.entries()) {
    if (now > entry.resetAt) rateLimitMap.delete(key);
  }
}, 60_000);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Rate limit AI endpoints (check before auth to avoid unnecessary session refresh)
  if (pathname.startsWith("/api/ai/")) {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "unknown";

    const { allowed, remaining, resetAt } = checkRateLimit(ip);

    if (!allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait before making more requests." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil((resetAt - Date.now()) / 1000)),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(resetAt / 1000)),
          },
        }
      );
    }

    const response = NextResponse.next();
    response.headers.set("X-RateLimit-Remaining", String(remaining));
    response.headers.set(
      "X-RateLimit-Reset",
      String(Math.ceil(resetAt / 1000))
    );
    return response;
  }

  // Auth session refresh + redirect for all other routes
  return updateSession(request);
}

export const config = {
  matcher: [
    // Match API routes (for rate limiting)
    "/api/:path*",
    // Match all page routes except static files (for future auth)
    {
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
