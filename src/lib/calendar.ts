import { addDays, format, isBefore, startOfMonth, startOfWeek } from "date-fns";
import type { DraftSummary, PublishedPost } from "@/types";

/** Local calendar day, e.g. "2026-11-25". Every calendar lookup uses the viewer's own timezone. */
export function dayKey(date: Date | string): string {
  return format(typeof date === "string" ? new Date(date) : date, "yyyy-MM-dd");
}

/** The 6 × 7 days shown for a month (weeks start on Monday), including the leading and trailing days of the neighbouring months. */
export function monthGrid(month: Date): Date[] {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export type CalendarEntry =
  | { kind: "scheduled"; id: string; at: string; title: string; content: string; draft: DraftSummary }
  | { kind: "failed"; id: string; at: string; title: string; content: string; draft: DraftSummary; error: string }
  | { kind: "published"; id: string; at: string; title: string; content: string; post: PublishedPost };

/**
 * What goes on the calendar: upcoming (and in-flight) scheduled posts, scheduled
 * posts that failed, and the publishing history, grouped by local day and sorted by time.
 */
export function calendarEntries(drafts: DraftSummary[], published: PublishedPost[]): Map<string, CalendarEntry[]> {
  const titles = new Map(drafts.map((d) => [d.id, d.title]));
  const entries: CalendarEntry[] = [];

  for (const draft of drafts) {
    if (!draft.scheduledAt) continue;
    const base = { id: `draft:${draft.id}`, at: draft.scheduledAt, title: draft.title, content: draft.finalContent, draft };
    if (draft.status === "scheduled" || draft.status === "publishing") entries.push({ kind: "scheduled", ...base });
    else if (draft.status === "draft" && draft.scheduleError) entries.push({ kind: "failed", ...base, error: draft.scheduleError });
  }
  for (const post of published) {
    // Failed attempts are already shown on their scheduled draft; simulations aren't real posts.
    if (post.status !== "published") continue;
    entries.push({
      kind: "published",
      id: `post:${post.id}`,
      at: post.publishedAt,
      title: (post.draftId && titles.get(post.draftId)) || firstLine(post.content),
      content: post.content,
      post,
    });
  }

  const byDay = new Map<string, CalendarEntry[]>();
  for (const entry of entries.sort((a, b) => a.at.localeCompare(b.at))) {
    const key = dayKey(entry.at);
    byDay.set(key, [...(byDay.get(key) ?? []), entry]);
  }
  return byDay;
}

function firstLine(text: string) {
  const line = text.split("\n").find((l) => l.trim()) ?? "LinkedIn post";
  return line.length > 60 ? `${line.slice(0, 57)}…` : line;
}

/**
 * A sensible default time for scheduling on `day`: 9:00 when that's still ahead,
 * otherwise the next full hour (at least ~5 minutes away).
 */
export function defaultScheduleTime(day: Date, now = new Date()): Date {
  const nine = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0, 0, 0);
  if (isBefore(now, nine)) return nine;
  const next = new Date(now.getTime() + 5 * 60_000);
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  return next;
}

/** Combine a local date with an "HH:mm" time string. */
export function atLocalTime(day: Date, time: string): Date {
  const [h = "0", m = "0"] = time.split(":");
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(h), Number(m), 0, 0);
}

export function timezoneLabel(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "your local time";
  }
}

/** "HH:mm" choices for a time picker, every `stepMinutes` across the day. */
export function timeOptions(stepMinutes = 15): string[] {
  const options: string[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += stepMinutes) {
    options.push(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
  }
  return options;
}

/** "3:00 AM" for an "HH:mm" value. */
export function formatTimeOption(time: string): string {
  return format(atLocalTime(new Date(2000, 0, 1), time), "h:mm a");
}

/** "GMT +05:30" for the viewer's offset on `date` (offsets change with daylight saving). */
export function gmtOffsetLabel(date: Date): string {
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  return `GMT ${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

/** "Today", "Tomorrow", "Thu, 27 Nov", or "Thu, 7 Jan 2027" outside this year. */
export function relativeDayLabel(day: Date, now = new Date()): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return format(day, day.getFullYear() === now.getFullYear() ? "EEE, d MMM" : "EEE, d MMM yyyy");
}
