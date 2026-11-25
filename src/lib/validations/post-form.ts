import { z } from "zod";

export const EVENT_TYPES = [
  "meetup",
  "conference",
  "hackathon",
  "workshop",
  "community",
  "webinar",
  "other",
] as const;

export const WRITING_STYLES = ["formal", "casual", "friendly", "excited", "storytelling"] as const;
export const POST_LENGTHS = ["short", "medium", "long"] as const;
export const TONES = ["professional", "personal", "community", "technical"] as const;
export const LANGUAGES = ["en", "hi", "mr"] as const;
/** The shape of the post: how the experience is told, independent of tone and style. */
export const POST_FORMATS = ["auto", "lessons", "how-to", "story", "do-dont", "behind-scenes", "milestone", "opinion"] as const;

export type EventType = (typeof EVENT_TYPES)[number];
export type WritingStyle = (typeof WRITING_STYLES)[number];
export type PostLength = (typeof POST_LENGTHS)[number];
export type Tone = (typeof TONES)[number];
export type Language = (typeof LANGUAGES)[number];
export type PostFormat = (typeof POST_FORMATS)[number];

export const POST_FORMAT_LABELS: Record<PostFormat, string> = {
  auto: "Auto",
  lessons: "Lessons learned",
  "how-to": "How-to",
  story: "Story",
  "do-dont": "Do this, not that",
  "behind-scenes": "Behind the scenes",
  milestone: "Milestone",
  opinion: "My take",
};

export const POST_FORMAT_HINTS: Record<PostFormat, string> = {
  auto: "Let the AI pick what fits your experience",
  lessons: "A few numbered takeaways from what happened",
  "how-to": "Steps someone else could follow",
  story: "One moment, told in order, then what it meant",
  "do-dont": "Contrasts: what worked versus what didn't",
  "behind-scenes": "How it really came together",
  milestone: "A win or first, with credit and gratitude",
  opinion: "A clear point of view, backed by what you saw",
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  meetup: "Meetup",
  conference: "Conference",
  hackathon: "Hackathon",
  workshop: "Workshop",
  community: "Community Event",
  webinar: "Webinar",
  other: "Other",
};

export const WRITING_STYLE_LABELS: Record<WritingStyle, string> = {
  formal: "Formal",
  casual: "Casual",
  friendly: "Friendly",
  excited: "Excited",
  storytelling: "Storytelling",
};

/** The word count each length aims for. */
export const POST_LENGTH_WORDS: Record<PostLength, number> = {
  short: 100,
  medium: 250,
  long: 400,
};

export const POST_LENGTH_LABELS: Record<PostLength, string> = {
  short: `Short · ${POST_LENGTH_WORDS.short} words`,
  medium: `Medium · ${POST_LENGTH_WORDS.medium} words`,
  long: `Long · ${POST_LENGTH_WORDS.long} words`,
};

export const TONE_LABELS: Record<Tone, string> = {
  professional: "Professional",
  personal: "Personal",
  community: "Community-focused",
  technical: "Technical",
};

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: "English",
  hi: "Hindi",
  mr: "Marathi",
};

const name = z.string().trim().min(1).max(80, "Keep names under 80 characters");
const shortText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);

export const linkedInProfileUrl = z
  .string()
  .trim()
  .url("Enter a full URL, including https://")
  .refine((value) => {
    try {
      const { hostname } = new URL(value);
      return hostname === "linkedin.com" || hostname.endsWith(".linkedin.com");
    } catch {
      return false;
    }
  }, "This should be a linkedin.com URL");

export const eventSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Add the event name")
    .max(120, "Keep the event name under 120 characters"),
  type: z.enum(EVENT_TYPES, { message: "Choose an event type" }),
  location: shortText(120),
  date: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Use a valid date")
    .optional(),
  description: shortText(2000),
});

export const peopleSchema = z.object({
  thanks: z.array(name).max(20, "Up to 20 names"),
  mentions: z.array(name).max(20, "Up to 20 names"),
  organizations: z.array(name).max(15, "Up to 15 organizations"),
  profileUrls: z.array(linkedInProfileUrl).max(10, "Up to 10 profile URLs"),
});

export const experienceSchema = z.object({
  whatHappened: z
    .string()
    .trim()
    .min(30, "Describe what happened in a sentence or two (at least 30 characters)")
    .max(4000, "Keep this under 4000 characters"),
  highlights: z.array(z.string().trim().min(1).max(240, "Keep each highlight under 240 characters")).max(10, "Up to 10 highlights"),
  learnings: shortText(3000),
  personal: shortText(2000),
  memorable: shortText(2000),
  instructions: shortText(1000),
});

export const preferencesSchema = z.object({
  style: z.enum(WRITING_STYLES),
  length: z.enum(POST_LENGTHS),
  tone: z.enum(TONES),
  hashtags: z.boolean(),
  emojis: z.boolean(),
  language: z.enum(LANGUAGES),
  format: z.enum(POST_FORMATS),
  cta: shortText(200),
});

export const postFormSchema = z.object({
  event: eventSchema,
  people: peopleSchema,
  experience: experienceSchema,
  preferences: preferencesSchema,
});

export type PostFormValues = z.infer<typeof postFormSchema>;
export type PostPreferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_PREFERENCES: PostPreferences = {
  style: "friendly",
  length: "medium",
  tone: "personal",
  hashtags: true,
  emojis: false,
  language: "en",
  format: "auto",
  cta: "",
};

export function emptyPostForm(preferences: Partial<PostPreferences> = {}): PostFormValues {
  return {
    event: { name: "", type: "meetup", location: "", date: "", description: "" },
    people: { thanks: [], mentions: [], organizations: [], profileUrls: [] },
    experience: {
      whatHappened: "",
      highlights: [],
      learnings: "",
      personal: "",
      memorable: "",
      instructions: "",
    },
    preferences: { ...DEFAULT_PREFERENCES, ...preferences },
  };
}

/**
 * Merge a partially stored form (from an older draft) onto the empty shape so the
 * form always receives every field.
 */
export function hydratePostForm(raw: unknown): PostFormValues {
  const base = emptyPostForm();
  if (!raw || typeof raw !== "object") return base;
  const value = raw as Partial<Record<keyof PostFormValues, Record<string, unknown>>>;
  return {
    event: { ...base.event, ...(value.event as object) },
    people: { ...base.people, ...(value.people as object) },
    experience: { ...base.experience, ...(value.experience as object) },
    preferences: { ...base.preferences, ...(value.preferences as object) },
  } as PostFormValues;
}
