import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseEnv } from "@/lib/config";
import { ApiError } from "@/lib/api/errors";

/** Supabase client bound to the signed-in user's session (RLS applies). */
export async function createClient(): Promise<SupabaseClient> {
  const { url, publishableKey } = supabaseEnv();
  if (!url || !publishableKey) {
    throw new ApiError(503, "NOT_CONFIGURED", "Supabase is not configured.");
  }
  const cookieStore = await cookies();
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

/**
 * Service-role client. Bypasses RLS: only use it for server-only tables such as
 * linkedin_accounts, and always scope queries by the authenticated user's id.
 */
export function createAdminClient(): SupabaseClient {
  const { url, secretKey } = supabaseEnv();
  if (!url || !secretKey) {
    throw new ApiError(503, "NOT_CONFIGURED", "SUPABASE_SECRET_KEY is required for this action.");
  }
  return createSupabaseClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Returns the current user, or null when signed out / Supabase not configured. */
export async function getCurrentUser() {
  if (!supabaseEnv().configured) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

/** For route handlers: requires a signed-in user and returns them with a scoped client. */
export async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new ApiError(401, "UNAUTHORIZED", "Your session has expired. Please sign in again.");
  }
  return { supabase, user: data.user };
}
