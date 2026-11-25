import { countCharacters, LINKEDIN_POST_LIMIT } from "@/lib/content/text";

/** The scheduler checks once a minute, so anything sooner than this can't be honoured reliably. */
export const MIN_SCHEDULE_LEAD_MS = 2 * 60_000;
export const MAX_SCHEDULE_AHEAD_DAYS = 365;

/** Returns a user-facing reason the time can't be used, or null when it's fine. */
export function scheduleTimeProblem(scheduledAt: Date, now = new Date()): string | null {
  const time = scheduledAt.getTime();
  if (Number.isNaN(time)) return "Pick a valid date and time.";
  if (time < now.getTime() + MIN_SCHEDULE_LEAD_MS) return "Pick a time at least 2 minutes from now.";
  if (time > now.getTime() + MAX_SCHEDULE_AHEAD_DAYS * 86_400_000) return "Posts can be scheduled up to a year ahead.";
  return null;
}

export function scheduleContentProblem(content: string): string | null {
  if (!content.trim()) return "There's nothing to post yet. Write or generate the post first.";
  if (countCharacters(content) > LINKEDIN_POST_LIMIT) return `LinkedIn posts can be at most ${LINKEDIN_POST_LIMIT} characters.`;
  return null;
}
