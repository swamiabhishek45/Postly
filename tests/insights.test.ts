import { describe, expect, it } from "vitest";
import { coldDays, draftStage, momentTitle, weekStreak, weekStrip } from "@/lib/drafts/insights";
import { emptyPostForm } from "@/lib/validations/post-form";
import type { DraftSummary, PublishedPost } from "@/types";

function summary(overrides: Partial<DraftSummary> = {}): DraftSummary {
  return {
    id: "d",
    title: "t",
    eventName: "",
    formData: emptyPostForm(),
    generatedVariations: [],
    centralMessage: "",
    selectedVariation: null,
    finalContent: "",
    imageCount: 0,
    status: "draft",
    scheduledAt: null,
    scheduleError: null,
    generatedAt: null,
    createdAt: "2026-11-20T10:00:00.000Z",
    updatedAt: "2026-11-20T10:00:00.000Z",
    ...overrides,
  };
}

const post = (publishedAt: string, status: PublishedPost["status"] = "published"): PublishedPost => ({
  id: publishedAt,
  draftId: null,
  linkedinPostId: null,
  postUrl: null,
  content: "",
  status,
  error: null,
  publishedAt,
});

describe("draft insights", () => {
  it("derives a stage from what the draft holds", () => {
    expect(draftStage(summary())).toBe("idea");
    expect(draftStage(summary({ finalContent: "Hello" }))).toBe("written");
    expect(draftStage(summary({ status: "scheduled" }))).toBe("scheduled");
    expect(draftStage(summary({ scheduleError: "expired" }))).toBe("attention");
    expect(draftStage(summary({ status: "published" }))).toBe("published");
  });

  it("flags unposted drafts from a week or more ago, using the event date first", () => {
    const now = new Date(2026, 10, 27);
    expect(coldDays(summary({ createdAt: new Date(2026, 10, 25).toISOString() }), now)).toBeNull();
    const form = emptyPostForm();
    form.event.date = "2026-11-10";
    expect(coldDays(summary({ formData: form }), now)).toBe(17);
    expect(coldDays(summary({ formData: form, status: "scheduled" }), now)).toBeNull();
  });

  it("counts real posts and scheduled ones on the week strip", () => {
    const now = new Date(2026, 10, 27, 12); // Friday
    const week = weekStrip(
      [summary({ status: "scheduled", scheduledAt: new Date(2026, 10, 29, 9).toISOString() })],
      [post(new Date(2026, 10, 24, 9).toISOString()), post(new Date(2026, 10, 24, 10).toISOString(), "simulated")],
      now,
    );
    expect(week).toHaveLength(7);
    expect(week[1]).toMatchObject({ published: 1, isPast: true }); // Tuesday; simulations don't count
    expect(week[4]?.isToday).toBe(true);
    expect(week[6]?.scheduled).toBe(1);
  });

  it("keeps a streak alive until the current week ends", () => {
    const now = new Date(2026, 10, 27);
    const lastWeek = new Date(2026, 10, 18).toISOString();
    const twoWeeksAgo = new Date(2026, 10, 11).toISOString();
    expect(weekStreak([post(lastWeek), post(twoWeeksAgo)], now)).toBe(2);
    expect(weekStreak([post(new Date(2026, 10, 26).toISOString()), post(lastWeek)], now)).toBe(2);
    expect(weekStreak([post(twoWeeksAgo)], now)).toBe(0);
  });

  it("titles a moment from its first words", () => {
    expect(momentTitle("  Gave my first talk at the Pune JS meetup today, it went okay.")).toBe("Gave my first talk at the Pune");
    expect(momentTitle("")).toBe("Untitled moment");
  });
});
