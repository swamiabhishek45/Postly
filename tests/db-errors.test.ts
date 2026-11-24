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
      /supabase\/migrations\/0001_init\.sql/,
    );
    expect(() => databaseError("load your drafts", { code: "08006", message: "connection failure" })).toThrow(/Check your connection/);
  });
});

describe("invalid Supabase key", () => {
  it("explains a rejected server key instead of blaming the connection", () => {
    expect(() => databaseError("save your LinkedIn connection", { message: "Invalid API key" })).toThrow(/SUPABASE_SECRET_KEY/);
  });
});
