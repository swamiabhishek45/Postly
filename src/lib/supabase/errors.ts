import "server-only";
import { ApiError } from "@/lib/api/errors";

interface PostgrestLikeError {
  message: string;
  code?: string;
}

/**
 * Missing tables surface as PostgREST PGRST205 ("Could not find the table … in the
 * schema cache") or Postgres 42P01. Both mean the migration hasn't been applied.
 */
export function isMissingTable(error: PostgrestLikeError) {
  return error.code === "PGRST205" || error.code === "42P01" || /could not find the table|does not exist/i.test(error.message);
}

/**
 * A missing column (Postgres 42703, PostgREST PGRST204) means the tables exist but a
 * later migration hasn't been applied yet.
 */
export function isMissingColumn(error: PostgrestLikeError) {
  return error.code === "42703" || error.code === "PGRST204" || /column .* does not exist|could not find the .* column/i.test(error.message);
}

/** Log the real cause and throw a user-facing error that says what to do about it. */
export function databaseError(action: string, error: PostgrestLikeError): never {
  console.error(`[db] ${action}:`, error.code ?? "", error.message);
  if (isMissingColumn(error)) {
    throw new ApiError(
      503,
      "DATABASE_ERROR",
      `Couldn't ${action}: the database is missing a recent update. Run the newest SQL files in supabase/migrations (0003_scheduled_posts.sql and 0004_carousels.sql) in your Supabase project's SQL editor.`,
    );
  }
  if (isMissingTable(error)) {
    throw new ApiError(
      503,
      "DATABASE_ERROR",
      `Couldn't ${action}: the database tables haven't been created yet. Run the SQL files in supabase/migrations, in order, in your Supabase project's SQL editor.`,
    );
  }
  if (isInvalidKey(error)) {
    throw new ApiError(
      503,
      "DATABASE_ERROR",
      `Couldn't ${action}: Supabase rejected the API key. Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the publishable key from Supabase → Project Settings → API Keys, then restart the server.`,
    );
  }
  if (isRejectedSession(error)) {
    throw new ApiError(
      503,
      "DATABASE_ERROR",
      `Couldn't ${action}: Supabase didn't accept your Clerk sign-in. In Supabase → Authentication → Sign In / Providers → Third-Party Auth, add Clerk with your Clerk domain, and activate the Supabase integration in the Clerk dashboard (it adds the role: "authenticated" claim to session tokens; without it Supabase treats you as signed out).`,
    );
  }
  throw new ApiError(503, "DATABASE_ERROR", `Couldn't ${action}. Check your connection and try again.`);
}

/** Supabase answers "Invalid API key" when the key is malformed or from another project. */
export function isInvalidKey(error: PostgrestLikeError) {
  return /invalid api key|no api key found/i.test(error.message);
}

/**
 * Supabase couldn't verify the Clerk session token (third-party auth not set up), or
 * it verified it without the `authenticated` role, so row-level security refused the write.
 */
export function isRejectedSession(error: PostgrestLikeError) {
  return (
    error.code === "PGRST301" ||
    error.code === "PGRST303" ||
    error.code === "42501" ||
    /jws|jwt|no suitable key|row-level security/i.test(error.message)
  );
}
