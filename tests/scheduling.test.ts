import { describe, expect, it } from "vitest";
import { atLocalTime, calendarEntries, dayKey, defaultScheduleTime, monthGrid } from "@/lib/calendar";
import { scheduleContentProblem, scheduleTimeProblem } from "@/lib/scheduler/validate";
import type { DraftSummary, PublishedPost } from "@/types";

const now = new Date("2026-11-25T10:00:00Z");

describe("scheduleTimeProblem", () => {
  it("accepts a time comfortably in the future", () => {
    expect(scheduleTimeProblem(new Date("2026-11-26T09:00:00Z"), now)).toBeNull();
  });
  it("rejects the past and the next couple of minutes", () => {
    expect(scheduleTimeProblem(new Date("2026-11-25T09:00:00Z"), now)).toMatch(/2 minutes/);
    expect(scheduleTimeProblem(new Date("2026-11-25T10:01:00Z"), now)).toMatch(/2 minutes/);
  });
  it("rejects more than a year ahead and invalid dates", () => {
    expect(scheduleTimeProblem(new Date("2027-12-01T09:00:00Z"), now)).toMatch(/year/);
    expect(scheduleTimeProblem(new Date("nope"), now)).toMatch(/valid/);
  });
});

describe("scheduleContentProblem", () => {
  it("requires text within LinkedIn's limit", () => {
    expect(scheduleContentProblem("  ")).toMatch(/nothing to post/);
    expect(scheduleContentProblem("x".repeat(3001))).toMatch(/3000/);
    expect(scheduleContentProblem("Hello LinkedIn")).toBeNull();
  });
});

describe("monthGrid", () => {
  it("returns 6 Monday-first weeks covering the month", () => {
    const days = monthGrid(new Date(2026, 10, 15)); // November 2026 starts on a Sunday
    expect(days).toHaveLength(42);
    expect(days[0]!.getDay()).toBe(1);
    expect(dayKey(days[0]!)).toBe("2026-10-26");
    expect(days.some((d) => dayKey(d) === "2026-11-30")).toBe(true);
  });
});

describe("defaultScheduleTime / atLocalTime", () => {
  it("suggests 9:00 on a future day, or the next hour today", () => {
    const morning = new Date(2026, 10, 25, 7, 30);
    expect(defaultScheduleTime(new Date(2026, 10, 27), morning)).toEqual(new Date(2026, 10, 27, 9, 0));
    const afternoon = new Date(2026, 10, 25, 14, 20);
    expect(defaultScheduleTime(new Date(2026, 10, 25), afternoon)).toEqual(new Date(2026, 10, 25, 15, 0));
  });
  it("combines a day and HH:mm in local time", () => {
    expect(atLocalTime(new Date(2026, 10, 25), "18:45")).toEqual(new Date(2026, 10, 25, 18, 45));
  });
});

function draft(overrides: Partial<DraftSummary>): DraftSummary {
  return {
    id: "d1",
    title: "Meetup recap",
    eventName: "Meetup",
    formData: {} as DraftSummary["formData"],
    generatedVariations: [],
    centralMessage: "",
    selectedVariation: null,
    finalContent: "Post text",
    imageCount: 0,
    status: "draft",
    scheduledAt: null,
    scheduleError: null,
    generatedAt: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    ...overrides,
  };
}

describe("calendarEntries", () => {
  it("places scheduled, failed and published posts on their local day, sorted by time", () => {
    const scheduledAt = new Date(2026, 10, 27, 9, 0).toISOString();
    const failedAt = new Date(2026, 10, 27, 8, 0).toISOString();
    const publishedAt = new Date(2026, 10, 20, 12, 0).toISOString();
    const posts: PublishedPost[] = [
      { id: "p1", draftId: "d3", linkedinPostId: "urn", postUrl: "https://x", content: "Live", status: "published", error: null, publishedAt },
      { id: "p2", draftId: null, linkedinPostId: null, postUrl: null, content: "Sim", status: "simulated", error: null, publishedAt },
    ];
    const map = calendarEntries(
      [
        draft({ id: "d1", status: "scheduled", scheduledAt }),
        draft({ id: "d2", status: "draft", scheduledAt: failedAt, scheduleError: "Token expired" }),
        draft({ id: "d3", status: "published", scheduledAt: null, title: "Hackathon" }),
        draft({ id: "d4", status: "draft" }),
      ],
      posts,
    );
    expect(map.get("2026-11-27")?.map((e) => e.kind)).toEqual(["failed", "scheduled"]);
    const published = map.get("2026-11-20");
    expect(published).toHaveLength(1);
    expect(published?.[0]?.title).toBe("Hackathon");
  });
});

describe("schedule picker helpers", () => {
  it("lists times every 15 minutes and formats them in 12-hour time", async () => {
    const { timeOptions, formatTimeOption } = await import("@/lib/calendar");
    const options = timeOptions();
    expect(options).toHaveLength(96);
    expect(options[0]).toBe("00:00");
    expect(options.at(-1)).toBe("23:45");
    expect(formatTimeOption("03:00")).toBe("3:00 AM");
    expect(formatTimeOption("14:30")).toBe("2:30 PM");
  });

  it("labels days relative to today", async () => {
    const { relativeDayLabel } = await import("@/lib/calendar");
    const now = new Date(2026, 10, 25, 10);
    expect(relativeDayLabel(new Date(2026, 10, 25), now)).toBe("Today");
    expect(relativeDayLabel(new Date(2026, 10, 26), now)).toBe("Tomorrow");
    expect(relativeDayLabel(new Date(2026, 10, 27), now)).toBe("Fri, 27 Nov");
    expect(relativeDayLabel(new Date(2027, 0, 7), now)).toBe("Thu, 7 Jan 2027");
  });

  it("formats the GMT offset", async () => {
    const { gmtOffsetLabel } = await import("@/lib/calendar");
    expect(gmtOffsetLabel(new Date())).toMatch(/^GMT [+-]\d{2}:\d{2}$/);
  });
});
