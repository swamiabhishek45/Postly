import type { Carousel } from "@/lib/carousel/types";
import type { PostFormValues, PostPreferences, WritingStyle, PostLength, Tone, Language } from "@/lib/validations/post-form";

export const VARIATION_KEYS = ["professional", "storytelling", "casual"] as const;
export type VariationKey = (typeof VARIATION_KEYS)[number];

export const VARIATION_LABELS: Record<VariationKey, string> = {
  professional: "Professional",
  storytelling: "Storytelling",
  casual: "Casual",
};

/** One AI-generated post variation, plus the user's current edits to it. */
export interface PostVariation {
  key: VariationKey;
  title: string;
  hook: string;
  /** The text exactly as the AI produced it (body + hashtags). */
  original: string;
  /** The user's current text for this variation. Starts equal to `original`. */
  content: string;
  hashtags: string[];
  characterCount: number;
}

export interface GenerationResult {
  centralMessage: string;
  variations: PostVariation[];
  model: string;
  generatedAt: string;
}

export interface EventImage {
  id: string;
  name: string;
  /** Compressed JPEG data URL. */
  dataUrl: string;
}

/**
 * draft → scheduled → publishing → published. A scheduled post that fails to
 * publish returns to "draft" with `scheduleError` set.
 */
export type DraftStatus = "draft" | "scheduled" | "publishing" | "published";

export interface Draft {
  id: string;
  title: string;
  eventName: string;
  formData: PostFormValues;
  generatedVariations: PostVariation[];
  centralMessage: string;
  selectedVariation: VariationKey | null;
  finalContent: string;
  images: EventImage[];
  /** Slides made from this post, if any. */
  carousel: Carousel | null;
  status: DraftStatus;
  /** When the post is (or was) set to publish automatically. ISO timestamp. */
  scheduledAt: string | null;
  /** Why the last scheduled publish failed, if it did. */
  scheduleError: string | null;
  generatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A draft without its (potentially heavy) images, used in lists. */
export type DraftSummary = Omit<Draft, "images" | "carousel"> & { imageCount: number };

export type DraftInput = Partial<
  Pick<
    Draft,
    | "title"
    | "eventName"
    | "formData"
    | "generatedVariations"
    | "centralMessage"
    | "selectedVariation"
    | "finalContent"
    | "images"
    | "carousel"
    | "status"
    | "generatedAt"
  >
>;

export type PublishStatus = "published" | "simulated" | "failed";

export interface PublishedPost {
  id: string;
  draftId: string | null;
  linkedinPostId: string | null;
  postUrl: string | null;
  content: string;
  status: PublishStatus;
  error: string | null;
  publishedAt: string;
}

export interface WritingDefaults {
  style: WritingStyle;
  length: PostLength;
  tone: Tone;
  hashtags: boolean;
  emojis: boolean;
  language: Language;
  avoidPhrases: string[];
  /** Posts a week the user is aiming for; drives the streak on Home. */
  weeklyGoal: number;
  /** A few posts the user wrote themselves, so the AI can match their rhythm. */
  voiceSamples: string[];
}

export interface UserSettings {
  displayName: string;
  headline: string;
  avatarUrl: string;
  defaults: WritingDefaults;
}

export interface LinkedInStatus {
  /** The server can read LinkedIn tokens from Clerk. */
  configured: boolean;
  /** Names of missing env vars (never values). */
  missing: string[];
  /** Ready to publish: LinkedIn is linked to this account with permission to post. */
  connected: boolean;
  /** LinkedIn is linked, but the token is missing or lacks posting permission. */
  needsReconnect: boolean;
  profile: { name: string; email: string | null; picture: string | null } | null;
}

export interface AppConfig {
  storage: "supabase" | "local";
  ai: { configured: boolean; model: string };
  linkedin: { configured: boolean; missing: string[] };
  /** The server can publish scheduled posts on its own. */
  scheduling: { configured: boolean; missing: string[] };
  user: { id: string; name: string | null; email: string | null } | null;
}

export type { PostFormValues, PostPreferences };
