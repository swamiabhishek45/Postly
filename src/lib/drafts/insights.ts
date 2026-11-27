import { addDays, addWeeks, differenceInCalendarDays, startOfDay, startOfWeek } from "date-fns";
import { dayKey } from "@/lib/calendar";
import type { DraftSummary, PublishedPost } from "@/types";

/**
 * Where a draft is in its life, derived from what it holds (no extra column):
 *  - attention: a scheduled publish failed
 *  - idea:      details or a captured moment, nothing written yet
 *  - written:   has post text, not scheduled
 *  - scheduled: waiting to publish (or publishing now)
 *  - published
 */
export type DraftStage = "attention" | "idea" | "written" | "scheduled" | "published";

export const STAGE_ORDER: Exclude<DraftStage, "published">[] = ["attention", "idea", "written", "scheduled"];

export const STAGE_META: Record<DraftStage, { label: string; hint: string; color: string }> = {
  attention: { label: "Needs attention", hint: "A scheduled post didn't go out", color: "#df704d" },
  idea: { label: "Ideas", hint: "Moments waiting to be written", color: "#f5bb5c" },
  written: { label: "Written", hint: "Ready to schedule or post", color: "#8b7cf6" },
  scheduled: { label: "Scheduled", hint: "Publishing on their own", color: "#378fe9" },
  published: { label: "Published", hint: "Live on LinkedIn", color: "#6dae4f" },
};

export function draftStage(draft: DraftSummary): DraftStage {
  if (draft.status === "published") return "published";
  if (draft.status === "scheduled" || draft.status === "publishing") return "scheduled";
  if (draft.scheduleError) return "attention";
  if (draft.finalContent.trim()) return "written";
  return "idea";
}

/** When the thing the post is about happened: the event date if given, else when the draft was started. */
export function momentDate(draft: DraftSummary): Date {
  const date = draft.formData.event.date;
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(y!, m! - 1, d!);
  }
  return new Date(draft.createdAt);
}

/** Days since the moment, for unposted drafts old enough that the moment is fading (7+ days). */
export function coldDays(draft: DraftSummary, now = new Date()): number | null {
  const stage = draftStage(draft);
  if (stage !== "idea" && stage !== "written") return null;
  const days = differenceInCalendarDays(now, momentDate(draft));
  return days >= 7 ? days : null;
}

/** Drafts fading the fastest first, but only those still worth posting (under ~2 months). */
export function goingCold(drafts: DraftSummary[], now = new Date()): { draft: DraftSummary; days: number }[] {
  return drafts
    .map((draft) => ({ draft, days: coldDays(draft, now) }))
    .filter((x): x is { draft: DraftSummary; days: number } => x.days !== null && x.days <= 60)
    .sort((a, b) => b.days - a.days);
}

export interface WeekDay {
  date: Date;
  key: string;
  published: number;
  scheduled: number;
  isToday: boolean;
  isPast: boolean;
}

/** Monday to Sunday of the week containing `now`, with what went out (or will) each day. */
export function weekStrip(drafts: DraftSummary[], published: PublishedPost[], now = new Date()): WeekDay[] {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const today = startOfDay(now);
  const posted = countBy(published.filter((p) => p.status === "published").map((p) => dayKey(p.publishedAt)));
  const planned = countBy(
    drafts.filter((d) => (d.status === "scheduled" || d.status === "publishing") && d.scheduledAt).map((d) => dayKey(d.scheduledAt!)),
  );
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const key = dayKey(date);
    return {
      date,
      key,
      published: posted.get(key) ?? 0,
      scheduled: planned.get(key) ?? 0,
      isToday: key === dayKey(today),
      isPast: date < today,
    };
  });
}

/**
 * Weeks in a row with at least one real post. The current week counts once it has
 * a post; until then the streak is still alive from last week.
 */
export function weekStreak(published: PublishedPost[], now = new Date()): number {
  const weeks = new Set(
    published.filter((p) => p.status === "published").map((p) => dayKey(startOfWeek(new Date(p.publishedAt), { weekStartsOn: 1 }))),
  );
  let week = startOfWeek(now, { weekStartsOn: 1 });
  if (!weeks.has(dayKey(week))) week = addWeeks(week, -1);
  let streak = 0;
  while (weeks.has(dayKey(week))) {
    streak += 1;
    week = addWeeks(week, -1);
  }
  return streak;
}

function countBy(keys: string[]) {
  const map = new Map<string, number>();
  for (const key of keys) map.set(key, (map.get(key) ?? 0) + 1);
  return map;
}

/** A short title for a captured moment: its first few words. */
export function momentTitle(text: string): string {
  const words = text.trim().replace(/\s+/g, " ").split(" ").slice(0, 7).join(" ");
  const clean = words.replace(/[.,;:!?]+$/, "");
  return clean.length > 60 ? `${clean.slice(0, 57)}…` : clean || "Untitled moment";
}

/** Questions that pull a real, specific moment out of someone's week. */
export const MOMENT_PROMPTS = [
  "What surprised you this week?",
  "Who helped you recently, and how exactly?",
  "What did you get wrong, and what fixed it?",
  "What's one thing you'd tell yourself a month ago?",
  "Which conversation is still on your mind?",
  "What did you ship, finish or finally start?",
  "What did someone say that changed how you work?",
  "What's a small win nobody saw?",
  "What did you learn by breaking something?",
  "Which event or meetup left you with an idea?",
] as const;
