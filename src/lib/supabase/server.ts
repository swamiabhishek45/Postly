import "server-only";
import { auth } from "@clerk/nextjs/server";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/config";
import { ApiError } from "@/lib/api/errors";

/**
 * Supabase client that sends the signed-in user's Clerk session token.
 * Supabase verifies it through third-party auth, so row-level security
 * matches rows on the Clerk user id (`auth.jwt()->>'sub'`).
 */
export function createClient(): SupabaseClient {
  const { url, publishableKey } = supabaseEnv();
  if (!url || !publishableKey) {
    throw new ApiError(503, "NOT_CONFIGURED", "Supabase is not configured.");
  }
  return createSupabaseClient(url, publishableKey, {
    accessToken: async () => (await auth()).getToken(),
  });
}
