import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { schedulerEnv } from "@/lib/config";

/**
 * Server-only client with the Supabase secret key. It bypasses row-level
 * security, so it is used only by the scheduler, which has no signed-in user
 * and must filter every query by user id itself.
 */
export function createAdminClient(): SupabaseClient | null {
  const { url, secretKey } = schedulerEnv();
  if (!url || !secretKey) return null;
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
