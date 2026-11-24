import "server-only";
import { ApiError } from "@/lib/api/errors";

/**
 * Small fixed-window rate limiter kept in memory.
 * On Vercel each instance keeps its own window, so this is a guard against
 * accidental hammering, not a hard quota. Swap for Upstash/Redis if you need one.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, { limit, windowMs }: { limit: number; windowMs: number }) {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    }
    return;
  }

  if (bucket.count >= limit) {
    const seconds = Math.ceil((bucket.resetAt - now) / 1000);
    throw new ApiError(429, "RATE_LIMITED", `You're going a bit fast. Try again in ${seconds}s.`);
  }
  bucket.count += 1;
}
