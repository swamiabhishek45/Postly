import { describe, expect, it } from "vitest";
import { databaseError, isMissingTable } from "@/lib/supabase/errors";

describe("database errors", () => {
  it("recognises a missing table from PostgREST or Postgres", () => {
    expect(isMissingTable({ code: "PGRST205", message: "Could not find the table 'public.drafts' in the schema cache" })).toBe(true);
    expect(isMissingTable({ code: "42P01", message: 'relation "linkedin_accounts" does not exist' })).toBe(true);
    expect(isMissingTable({ code: "08006", message: "connection failure" })).toBe(false);
  });

  it("tells the user to run the migration when tables are missing", () => {
    expect(() => databaseError("save your LinkedIn connection", { code: "PGRST205", message: "Could not find the table" })).toThrow(
      /supabase\/migrations/,
    );
    expect(() => databaseError("load your drafts", { code: "08006", message: "connection failure" })).toThrow(/Check your connection/);
  });
});

describe("invalid Supabase key", () => {
  it("explains a rejected API key instead of blaming the connection", () => {
    expect(() => databaseError("save your settings", { message: "Invalid API key" })).toThrow(/PUBLISHABLE_KEY/);
  });
});

describe("Clerk session not accepted by Supabase", () => {
  it("points to the third-party auth setup", () => {
    expect(() => databaseError("load your drafts", { code: "PGRST301", message: "No suitable key or wrong key type" })).toThrow(
      /Third-Party Auth/,
    );
    expect(() =>
      databaseError("save your draft", { code: "42501", message: 'new row violates row-level security policy for table "drafts"' }),
    ).toThrow(/Third-Party Auth/);
  });
});

describe("missing columns", () => {
  it("asks for the newest migration instead of saying the tables are missing", async () => {
    const { databaseError } = await import("@/lib/supabase/errors");
    expect(() => databaseError("load your drafts", { code: "42703", message: "column drafts.scheduled_at does not exist" })).toThrow(
      /0003_scheduled_posts.sql and 0004/,
    );
  });
});
