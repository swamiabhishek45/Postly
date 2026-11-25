import { z } from "zod";
import { SLIDE_LAYOUTS } from "@/lib/carousel/types";

const variationSchema = z.object({
  title: z.string().describe("2 to 5 words describing this variation's angle"),
  hook: z.string().describe("The exact opening line of the post"),
  post: z.string().describe("The complete post body, beginning with the hook, without hashtags"),
  hashtags: z.array(z.string()).describe("3 to 5 hashtags without the # symbol, or empty if disabled"),
});

/**
 * Structured output contract for generation. Three named keys (rather than an
 * array) guarantee exactly one variation of each kind under strict JSON schema.
 */
export const generationOutputSchema = z.object({
  centralMessage: z.string().describe("One sentence: the core story or message of this experience"),
  professional: variationSchema,
  storytelling: variationSchema,
  casual: variationSchema,
});

export const refineOutputSchema = z.object({
  post: z.string().describe("The complete edited post"),
});

export type GenerationOutput = z.infer<typeof generationOutputSchema>;

/** One carousel slide. Every field is always present (strict JSON schema); unused ones are empty. */
const carouselSlideOutput = z.object({
  layout: z.enum(SLIDE_LAYOUTS).describe("cover for the first slide, outro for the last; point, list, quote or stat in between"),
  eyebrow: z.string().describe("Optional tiny label above the title, at most 4 words, or empty"),
  title: z.string().describe("The slide's headline. At most 12 words. For stat: the number itself, e.g. '40+'"),
  body: z.string().describe("Optional supporting text, at most 30 words, or empty"),
  items: z.array(z.string()).describe("Only for list slides: 2 to 5 items of at most 10 words each; otherwise empty"),
});

export const carouselOutputSchema = z.object({
  slides: z.array(carouselSlideOutput).describe("The slides in order"),
});
