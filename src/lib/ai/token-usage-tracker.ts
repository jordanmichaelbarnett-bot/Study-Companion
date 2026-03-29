/**
 * Tracks Gemini API token usage for rate limit awareness.
 *
 * Gemini 2.5 Flash free tier limits (as of March 2026):
 * - 15 requests per minute (RPM)
 * - 1,000,000 tokens per minute (TPM)
 * - 1,500 requests per day (RPD)
 *
 * This tracker runs in-memory on the server. Resets on restart.
 * Good enough for a single-user MVP.
 */

interface UsageEntry {
  timestamp: number;
  tokens: number;
}

// In-memory usage log
const usageLog: UsageEntry[] = [];

// Gemini 2.5 Flash free tier limits
const LIMITS = {
  requestsPerMinute: 15,
  tokensPerMinute: 1_000_000,
  requestsPerDay: 1_500,
} as const;

/**
 * Record a token usage event.
 */
export function recordUsage(tokens: number): void {
  usageLog.push({ timestamp: Date.now(), tokens });

  // Prune entries older than 24 hours
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  while (usageLog.length > 0 && usageLog[0].timestamp < cutoff) {
    usageLog.shift();
  }
}

/**
 * Get current usage stats and time until rate limits reset.
 */
export function getUsageStats() {
  const now = Date.now();
  const oneMinuteAgo = now - 60 * 1000;
  const oneDayAgo = now - 24 * 60 * 60 * 1000;

  // Calculate usage in the last minute
  const lastMinute = usageLog.filter((e) => e.timestamp >= oneMinuteAgo);
  const requestsThisMinute = lastMinute.length;
  const tokensThisMinute = lastMinute.reduce((sum, e) => sum + e.tokens, 0);

  // Calculate usage in the last day
  const lastDay = usageLog.filter((e) => e.timestamp >= oneDayAgo);
  const requestsToday = lastDay.length;
  const tokensToday = lastDay.reduce((sum, e) => sum + e.tokens, 0);

  // Calculate time until oldest entry in the minute window expires
  let minuteResetMs = 0;
  if (requestsThisMinute >= LIMITS.requestsPerMinute && lastMinute.length > 0) {
    minuteResetMs = lastMinute[0].timestamp + 60 * 1000 - now;
  }
  if (tokensThisMinute >= LIMITS.tokensPerMinute && lastMinute.length > 0) {
    const tokenResetMs = lastMinute[0].timestamp + 60 * 1000 - now;
    minuteResetMs = Math.max(minuteResetMs, tokenResetMs);
  }

  // Calculate time until oldest entry in the day window expires
  let dayResetMs = 0;
  if (requestsToday >= LIMITS.requestsPerDay && lastDay.length > 0) {
    dayResetMs = lastDay[0].timestamp + 24 * 60 * 60 * 1000 - now;
  }

  const resetMs = Math.max(minuteResetMs, dayResetMs, 0);

  // Determine if we're rate limited
  const isRateLimited =
    requestsThisMinute >= LIMITS.requestsPerMinute ||
    tokensThisMinute >= LIMITS.tokensPerMinute ||
    requestsToday >= LIMITS.requestsPerDay;

  return {
    limits: LIMITS,
    usage: {
      requestsThisMinute,
      tokensThisMinute,
      requestsToday,
      tokensToday,
    },
    remaining: {
      requestsThisMinute: Math.max(0, LIMITS.requestsPerMinute - requestsThisMinute),
      tokensThisMinute: Math.max(0, LIMITS.tokensPerMinute - tokensThisMinute),
      requestsToday: Math.max(0, LIMITS.requestsPerDay - requestsToday),
    },
    isRateLimited,
    resetMs,
    resetFormatted: formatDuration(resetMs),
  };
}

function formatDuration(ms: number): string {
  if (ms <= 0) return "";

  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}hr`);
  if (minutes > 0) parts.push(`${minutes}min`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}sec`);

  return parts.join(" ");
}
