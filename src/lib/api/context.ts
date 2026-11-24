import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/config";
import { requireUser } from "@/lib/supabase/server";
import { ApiError } from "./errors";

export type RequestContext =
  | { mode: "supabase"; userId: string; supabase: SupabaseClient }
  | { mode: "local"; userId: null; supabase: null };

/**
 * In Supabase mode every API call requires a signed-in user.
 * In local mode (no Supabase env) there is no account system; data lives in the browser.
 */
export async function getRequestContext(): Promise<RequestContext> {
  // API responses depend on the session and runtime env: never prerender them.
  await connection();
  if (!isSupabaseConfigured()) return { mode: "local", userId: null, supabase: null };
  const { supabase, user } = await requireUser();
  return { mode: "supabase", userId: user.id, supabase };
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
