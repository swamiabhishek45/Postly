import "server-only";
import { auth } from "@clerk/nextjs/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { ApiError } from "./errors";

export type RequestContext =
  | { mode: "supabase"; userId: string; supabase: SupabaseClient }
  | { mode: "local"; userId: string; supabase: null };

/**
 * Every API call requires a signed-in Clerk user.
 * With Supabase configured, data lives in the database; otherwise in the browser ("local mode").
 */
export async function getRequestContext(): Promise<RequestContext> {
  // API responses depend on the session and runtime env: never prerender them.
  await connection();
  const { userId } = await auth();
  if (!userId) throw new ApiError(401, "UNAUTHORIZED", "Your session has expired. Please sign in again.");
  if (!isSupabaseConfigured()) return { mode: "local", userId, supabase: null };
  return { mode: "supabase", userId, supabase: createClient() };
}

/** For endpoints that only exist when Supabase is configured (cloud drafts, history, settings). */
export async function requireSupabase(): Promise<Extract<RequestContext, { mode: "supabase" }>> {
  const ctx = await getRequestContext();
  if (ctx.mode !== "supabase") {
    throw new ApiError(
      503,
      "NOT_CONFIGURED",
      "Cloud storage needs Supabase. In local mode your data is stored in this browser.",
    );
  }
  return ctx;
}
