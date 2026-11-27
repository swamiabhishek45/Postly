import { z } from "zod";
import { VARIATION_KEYS } from "@/types";
import { LINKEDIN_POST_LIMIT } from "@/lib/content/text";
import { carouselSchema } from "@/lib/carousel/types";
import { hydratePostForm, LANGUAGES, POST_LENGTHS, TONES, WRITING_STYLES } from "./post-form";

export const MAX_IMAGES = 6;
export const MAX_VOICE_SAMPLES = 3;
export const VOICE_SAMPLE_MAX = 3000;
/** ~1.5 MB of base64 per compressed image. */
const MAX_IMAGE_DATA_URL = 2_000_000;

export const variationSchema = z.object({
  key: z.enum(VARIATION_KEYS),
  title: z.string().max(120),
  hook: z.string().max(1000),
  original: z.string().max(LINKEDIN_POST_LIMIT * 2),
  content: z.string().max(LINKEDIN_POST_LIMIT * 2),
  hashtags: z.array(z.string().max(80)).max(10),
  characterCount: z.number().int().nonnegative(),
});

export const imageSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(200),
  dataUrl: z
    .string()
    .max(MAX_IMAGE_DATA_URL, "Image is too large")
    .regex(/^data:image\/(jpeg|png|webp|gif);base64,/, "Unsupported image"),
});

/** Drafts are allowed to be incomplete, so the form itself is stored loosely and re-hydrated on read. */
export const draftInputSchema = z
  .object({
    title: z.string().trim().max(160),
    eventName: z.string().trim().max(160),
    formData: z.record(z.string(), z.unknown()).transform((value) => hydratePostForm(value)),
    generatedVariations: z.array(variationSchema).max(3),
    centralMessage: z.string().max(1000),
    selectedVariation: z.enum(VARIATION_KEYS).nullable(),
    finalContent: z.string().max(LINKEDIN_POST_LIMIT * 2),
    images: z.array(imageSchema).max(MAX_IMAGES, `Up to ${MAX_IMAGES} images`),
    carousel: carouselSchema.nullable(),
    status: z.enum(["draft", "published"]),
    // Postgres returns timestamps with an offset ("+00:00"), so a reopened draft sends one back.
    generatedAt: z.iso.datetime({ offset: true }).nullable(),
  })
  .partial();

export const writingDefaultsSchema = z.object({
  style: z.enum(WRITING_STYLES),
  length: z.enum(POST_LENGTHS),
  tone: z.enum(TONES),
  hashtags: z.boolean(),
  emojis: z.boolean(),
  language: z.enum(LANGUAGES),
  avoidPhrases: z.array(z.string().trim().min(1).max(60)).max(40, "Up to 40 phrases"),
  weeklyGoal: z.number().int().min(1).max(7),
  voiceSamples: z.array(z.string().trim().max(VOICE_SAMPLE_MAX, `Keep each sample under ${VOICE_SAMPLE_MAX} characters`)).max(MAX_VOICE_SAMPLES),
});

export const userSettingsSchema = z.object({
  displayName: z.string().trim().max(80),
  headline: z.string().trim().max(160),
  avatarUrl: z
    .string()
    .trim()
    .max(400_000)
    .refine((v) => v === "" || /^https:\/\//.test(v) || /^data:image\/(jpeg|png|webp);base64,/.test(v), "Use an https:// image URL"),
  defaults: writingDefaultsSchema,
});
