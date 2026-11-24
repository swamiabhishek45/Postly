import "server-only";
import { isSupabaseConfigured, linkedInEnv, openAIEnv } from "@/lib/config";
import { getCurrentUser } from "@/lib/supabase/server";
import type { AppConfig } from "@/types";

/** What the client is allowed to know about server configuration: booleans and names, never values. */
export async function getAppConfig(): Promise<AppConfig> {
  const supabase = isSupabaseConfigured();
  const ai = openAIEnv();
  const linkedin = linkedInEnv();
  const user = supabase ? await getCurrentUser() : null;
  return {
    storage: supabase ? "supabase" : "local",
    ai: { configured: ai.configured, model: ai.model },
    linkedin: { configured: linkedin.configured, missing: linkedin.missing },
    user: user ? { id: user.id, email: user.email ?? null } : null,
  };
}
