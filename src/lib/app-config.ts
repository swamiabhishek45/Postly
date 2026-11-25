import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { isSupabaseConfigured, linkedInEnv, openAIEnv, schedulerEnv } from "@/lib/config";
import type { AppConfig } from "@/types";

/** What the client is allowed to know about server configuration: booleans and names, never values. */
export async function getAppConfig(): Promise<AppConfig> {
  const ai = openAIEnv();
  const linkedin = linkedInEnv();
  const user = await currentUser();
  return {
    storage: isSupabaseConfigured() ? "supabase" : "local",
    ai: { configured: ai.configured, model: ai.model },
    linkedin: { configured: linkedin.configured, missing: linkedin.missing },
    scheduling: (() => {
      const scheduler = schedulerEnv();
      return { configured: scheduler.configured && isSupabaseConfigured(), missing: scheduler.missing };
    })(),
    user: user
      ? { id: user.id, name: user.fullName, email: user.primaryEmailAddress?.emailAddress ?? null }
      : null,
  };
}
