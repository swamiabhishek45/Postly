import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { handler } from "@/lib/api/server";
import { schedulerEnv } from "@/lib/config";
import { publishDueScheduledPosts } from "@/lib/scheduler/publish-due";

// Several photo uploads per post can take a while.
export const maxDuration = 60;

function authorized(header: string | null, secret: string) {
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Publishes due scheduled posts. For hosts where the built-in timer can't run
 * (serverless), call this every minute with `Authorization: Bearer $CRON_SECRET`.
 * Vercel Cron sends that header automatically when CRON_SECRET is set.
 */
export const GET = handler(async (request: Request) => {
  const env = schedulerEnv();
  if (!env.cronSecret) throw new ApiError(503, "NOT_CONFIGURED", "Set CRON_SECRET to enable this endpoint.");
  if (!authorized(request.headers.get("authorization"), env.cronSecret)) {
    throw new ApiError(401, "UNAUTHORIZED", "Invalid cron secret.");
  }
  if (!env.configured) throw new ApiError(503, "NOT_CONFIGURED", `Missing: ${env.missing.join(", ")}.`);
  return NextResponse.json(await publishDueScheduledPosts());
});
