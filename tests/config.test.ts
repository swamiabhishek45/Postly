import { describe, expect, it } from "vitest";
import { looksLikeSupabaseSecretKey } from "@/lib/config";

describe("looksLikeSupabaseSecretKey", () => {
  it("accepts new-style and legacy service-role keys", () => {
    expect(looksLikeSupabaseSecretKey("sb_secret_abc123")).toBe(true);
    expect(looksLikeSupabaseSecretKey("eyJhbGciOi.eyJyb2xlIjoi.c2lnbmF0dXJl")).toBe(true);
  });
  it("rejects random strings and publishable keys", () => {
    expect(looksLikeSupabaseSecretKey("q8Zk3+XyT0p1v/2sQ9wL4mN7bC6dE5fG8hJ1kL0aB2c=")).toBe(false);
    expect(looksLikeSupabaseSecretKey("sb_publishable_abc123")).toBe(false);
  });
});
