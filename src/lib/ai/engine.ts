import "server-only";
import { createOpenAI } from "@ai-sdk/openai";
import { APICallError, generateText, NoObjectGeneratedError, NoOutputGeneratedError, Output, RetryError } from "ai";
import { openAIEnv } from "@/lib/config";
import { ApiError } from "@/lib/api/errors";
import {
  composePost,
  countCharacters,
  normalizeHashtags,
  sanitizeGeneratedPost,
  splitTrailingHashtags,
} from "@/lib/content/text";
import type { PostFormValues } from "@/lib/validations/post-form";
import { VARIATION_KEYS, type GenerationResult, type PostVariation } from "@/types";
import { blankSlide, MAX_SLIDES, type CarouselSlide } from "@/lib/carousel/types";
import { buildCarouselPrompt, buildGenerationPrompt, buildRefinePrompt, buildSystemInstructions, type RefineAction } from "./prompts";
import { carouselOutputSchema, generationOutputSchema, refineOutputSchema } from "./schemas";

const GENERATION_TIMEOUT_MS = 90_000;
const REFINE_TIMEOUT_MS = 45_000;

function getModel() {
  const { apiKey, model } = openAIEnv();
  if (!apiKey) {
    throw new ApiError(
      503,
      "NOT_CONFIGURED",
      "AI generation isn't configured. Add OPENAI_API_KEY to your environment and restart the server.",
    );
  }
  return { model: createOpenAI({ apiKey })(model), modelId: model };
}

export async function generateVariations(
  form: PostFormValues,
  options: { avoidPhrases: string[]; signal?: AbortSignal },
): Promise<GenerationResult> {
  const { model, modelId } = getModel();

  try {
    const result = await generateText({
      model,
      instructions: buildSystemInstructions({ avoidPhrases: options.avoidPhrases }),
      prompt: buildGenerationPrompt(form),
      output: Output.object({ schema: generationOutputSchema }),
      maxRetries: 2,
      timeout: GENERATION_TIMEOUT_MS,
      abortSignal: options.signal,
    });
    const output = result.output;

    const { emojis, hashtags: hashtagsEnabled } = form.preferences;

    const variations: PostVariation[] = VARIATION_KEYS.map((key) => {
      const raw = output[key];
      // Move any hashtags the model left in the body into the hashtag list.
      const { body, hashtags: inline } = splitTrailingHashtags(raw.post);
      const hashtags = hashtagsEnabled ? normalizeHashtags([...raw.hashtags, ...inline]) : [];
      const cleanBody = sanitizeGeneratedPost(body, { emojis });
      const content = composePost(cleanBody, hashtags);
      return {
        key,
        title: raw.title.trim() || key,
        hook: sanitizeGeneratedPost(raw.hook, { emojis }),
        original: content,
        content,
        hashtags,
        characterCount: countCharacters(content),
      };
    });

    return {
      centralMessage: output.centralMessage.trim(),
      variations,
      model: modelId,
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    throw toApiError(error);
  }
}

export async function refinePost(input: {
  action: RefineAction;
  content: string;
  emojis: boolean;
  hashtags: boolean;
  avoidPhrases: string[];
  signal?: AbortSignal;
}): Promise<string> {
  const { model } = getModel();
  try {
    const result = await generateText({
      model,
      instructions: buildSystemInstructions({ avoidPhrases: input.avoidPhrases }),
      prompt: buildRefinePrompt(input),
      output: Output.object({ schema: refineOutputSchema }),
      maxRetries: 2,
      timeout: REFINE_TIMEOUT_MS,
      abortSignal: input.signal,
    });
    const post = sanitizeGeneratedPost(result.output.post, { emojis: input.emojis });
    if (!post) throw new ApiError(502, "AI_INVALID_OUTPUT", "The AI returned an empty post. Please try again.");
    return post;
  } catch (error) {
    throw toApiError(error);
  }
}

const clean = (text: string, max: number) => text.replace(/\s*\u2014\s*/g, ", ").replace(/\s+/g, " ").trim().slice(0, max);

/** Turn a finished post into carousel slides. */
export async function generateCarouselSlides(input: {
  post: string;
  slideCount: number | null;
  topic: string;
  avoidPhrases: string[];
  signal?: AbortSignal;
}): Promise<CarouselSlide[]> {
  const { model } = getModel();
  try {
    const result = await generateText({
      model,
      instructions: buildSystemInstructions({ avoidPhrases: input.avoidPhrases }),
      prompt: buildCarouselPrompt(input),
      output: Output.object({ schema: carouselOutputSchema }),
      maxRetries: 2,
      timeout: REFINE_TIMEOUT_MS,
      abortSignal: input.signal,
    });
    const slides = result.output.slides
      .slice(0, MAX_SLIDES)
      .map((slide) => ({
        ...blankSlide(slide.layout),
        eyebrow: clean(slide.eyebrow, 80),
        title: clean(slide.title, 240),
        body: clean(slide.body, 600),
        items: slide.layout === "list" ? slide.items.map((item) => clean(item, 160)).filter(Boolean).slice(0, 6) : [],
      }))
      .filter((slide) => slide.title || slide.body || slide.items.length);
    if (!slides.length) throw new ApiError(502, "AI_INVALID_OUTPUT", "The AI didn't return any slides. Please try again.");
    return slides;
  } catch (error) {
    throw toApiError(error);
  }
}

/** Translate SDK / provider failures into user-facing messages. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  const underlying = RetryError.isInstance(error) ? error.lastError : error;

  if (APICallError.isInstance(underlying)) {
    const status = underlying.statusCode ?? 0;
    if (status === 401 || status === 403) {
      return new ApiError(502, "AI_AUTH", "OpenAI rejected the API key. Check OPENAI_API_KEY on the server.");
    }
    if (status === 429) {
      const quota = /quota|billing/i.test(underlying.responseBody ?? "");
      return new ApiError(
        429,
        "AI_RATE_LIMITED",
        quota
          ? "The OpenAI account is out of credits. Check billing on the OpenAI dashboard."
          : "OpenAI is rate limiting requests right now. Wait a moment and try again.",
      );
    }
    if (status === 404) {
      return new ApiError(502, "AI_ERROR", "The configured OpenAI model isn't available. Check OPENAI_MODEL.");
    }
    if (status === 400) {
      return new ApiError(502, "AI_ERROR", "OpenAI couldn't process this request. Try shortening your input.");
    }
    if (status >= 500) {
      return new ApiError(502, "AI_ERROR", "OpenAI is having trouble right now. Please try again in a minute.");
    }
  }

  if (NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error)) {
    return new ApiError(502, "AI_INVALID_OUTPUT", "The AI returned an incomplete response. Please try again.");
  }

  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError" || /timed? ?out/i.test(error.message))) {
    return new ApiError(504, "AI_ERROR", "Generation took too long and was stopped. Please try again.");
  }

  console.error("[ai] unexpected error", error);
  return new ApiError(502, "AI_ERROR", "Something went wrong while generating. Please try again.");
}
