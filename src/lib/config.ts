import "server-only";

/**
 * Central place for reading environment configuration on the server.
 * Only booleans and env var *names* ever leave this module for the client.
 */

export const DEFAULT_OPENAI_MODEL = "gpt-5.4-mini";
export const DEFAULT_LINKEDIN_API_VERSION = "202610";

function read(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : undefined;
}

export function supabaseEnv() {
  const url = read("NEXT_PUBLIC_SUPABASE_URL");
  const publishableKey =
    read("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ?? read("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  return { url, publishableKey, configured: Boolean(url && publishableKey) };
}

export function isSupabaseConfigured() {
  return supabaseEnv().configured;
}

export function openAIEnv() {
  return {
    apiKey: read("OPENAI_API_KEY"),
    model: read("OPENAI_MODEL") ?? DEFAULT_OPENAI_MODEL,
    configured: Boolean(read("OPENAI_API_KEY")),
  };
}

/**
 * LinkedIn sign-in and publishing go through Clerk: Clerk runs the OAuth flow with
 * your LinkedIn app's credentials and stores the access token. The server only
 * needs Clerk's secret key to read that token.
 */
export function linkedInEnv() {
  const apiVersion = read("LINKEDIN_API_VERSION") ?? DEFAULT_LINKEDIN_API_VERSION;
  const missing: string[] = [];
  if (!read("CLERK_SECRET_KEY")) missing.push("CLERK_SECRET_KEY");
  return { apiVersion, missing, configured: missing.length === 0 };
}
