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
  const secretKey = read("SUPABASE_SECRET_KEY") ?? read("SUPABASE_SERVICE_ROLE_KEY");
  return { url, publishableKey, secretKey, configured: Boolean(url && publishableKey) };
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

export function linkedInEnv() {
  const clientId = read("LINKEDIN_CLIENT_ID");
  const clientSecret = read("LINKEDIN_CLIENT_SECRET");
  const redirectUri = read("LINKEDIN_REDIRECT_URI");
  const encryptionKey = read("TOKEN_ENCRYPTION_KEY");
  const apiVersion = read("LINKEDIN_API_VERSION") ?? DEFAULT_LINKEDIN_API_VERSION;

  const missing: string[] = [];
  if (!clientId) missing.push("LINKEDIN_CLIENT_ID");
  if (!clientSecret) missing.push("LINKEDIN_CLIENT_SECRET");
  if (!redirectUri) missing.push("LINKEDIN_REDIRECT_URI");
  if (!encryptionKey) missing.push("TOKEN_ENCRYPTION_KEY");
  // With Supabase, tokens live in a table only the service role can read.
  if (isSupabaseConfigured()) {
    const { secretKey } = supabaseEnv();
    if (!secretKey) missing.push("SUPABASE_SECRET_KEY");
    // Supabase secret keys start with sb_secret_ (or are legacy service_role JWTs).
    else if (!looksLikeSupabaseSecretKey(secretKey)) missing.push("SUPABASE_SECRET_KEY (not a Supabase secret key)");
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    encryptionKey,
    apiVersion,
    missing,
    configured: missing.length === 0,
  };
}

export function looksLikeSupabaseSecretKey(value: string) {
  return value.startsWith("sb_secret_") || /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(value);
}
