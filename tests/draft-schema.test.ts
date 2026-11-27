import { describe, expect, it } from "vitest";
import { draftInputSchema } from "@/lib/validations/draft";

describe("draftInputSchema", () => {
  it("accepts generatedAt with a UTC offset, as Postgres returns it", () => {
    for (const generatedAt of ["2026-11-27T10:32:11.123Z", "2026-11-27T10:32:11.123456+00:00", null]) {
      expect(draftInputSchema.safeParse({ generatedAt }).success).toBe(true);
    }
  });

  it("still rejects a value that isn't a timestamp", () => {
    expect(draftInputSchema.safeParse({ generatedAt: "yesterday" }).success).toBe(false);
  });
});
