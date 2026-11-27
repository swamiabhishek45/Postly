import { NextResponse } from "next/server";
import { z } from "zod";
import { generateVariations } from "@/lib/ai/engine";
import { getRequestContext } from "@/lib/api/context";
import { withCharge } from "@/lib/billing/ledger";
import { clientKey, handler, parseBody } from "@/lib/api/server";
import { rateLimit } from "@/lib/rate-limit";
import { MAX_VOICE_SAMPLES, VOICE_SAMPLE_MAX } from "@/lib/validations/draft";
import { postFormSchema } from "@/lib/validations/post-form";

export const maxDuration = 120;

const bodySchema = z.object({
  form: postFormSchema,
  avoidPhrases: z.array(z.string().trim().max(60)).max(40).default([]),
  voiceSamples: z.array(z.string().trim().max(VOICE_SAMPLE_MAX)).max(MAX_VOICE_SAMPLES).default([]),
});

export const POST = handler(async (request: Request) => {
  const ctx = await getRequestContext();
  rateLimit(`generate:${clientKey(request, ctx.userId)}`, { limit: 8, windowMs: 60_000 });
  const { form, avoidPhrases, voiceSamples } = await parseBody(request, bodySchema);
  // Each generate or regenerate is one post: free allowance first, then a credit. Refunded if it fails.
  const result = await withCharge(ctx.userId, "post", () => generateVariations(form, { avoidPhrases, voiceSamples, signal: request.signal }));
  return NextResponse.json(result);
});
