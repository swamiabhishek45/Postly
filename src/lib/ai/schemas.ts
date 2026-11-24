import { z } from "zod";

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
