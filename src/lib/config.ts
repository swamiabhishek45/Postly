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
 * Scheduled posts are published by the server while the user is away, so it
 * needs database access that doesn't depend on a signed-in session (the secret
 * key bypasses row-level security; it never leaves the server) plus Clerk to
 * read each user's LinkedIn token.
 */
export function schedulerEnv() {
  const { url } = supabaseEnv();
  const secretKey = read("SUPABASE_SECRET_KEY") ?? read("SUPABASE_SERVICE_ROLE_KEY");
  const missing: string[] = [];
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!secretKey) missing.push("SUPABASE_SECRET_KEY");
  if (!read("CLERK_SECRET_KEY")) missing.push("CLERK_SECRET_KEY");
  return {
    url,
    secretKey,
    /** Protects /api/cron/publish-scheduled. Optional: the built-in timer doesn't need it. */
    cronSecret: read("CRON_SECRET"),
    /** Set SCHEDULER=off to disable the built-in timer (e.g. when an external cron calls the endpoint). */
    timerEnabled: read("SCHEDULER") !== "off",
    missing,
    configured: missing.length === 0,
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

/**
 * Razorpay sells credit packs. The key id is public (Checkout needs it); the secrets stay here.
 * The webhook secret is optional: the browser's verified callback already credits a payment,
 * and the webhook only covers a tab closed before that call finished.
 */
export function razorpayEnv() {
  const keyId = read("RAZORPAY_KEY_ID");
  const keySecret = read("RAZORPAY_KEY_SECRET");
  const missing: string[] = [];
  if (!keyId) missing.push("RAZORPAY_KEY_ID");
  if (!keySecret) missing.push("RAZORPAY_KEY_SECRET");
  return { keyId, keySecret, webhookSecret: read("RAZORPAY_WEBHOOK_SECRET"), missing, configured: missing.length === 0 };
}
