import { NextResponse } from "next/server";
import { z } from "zod";
import { generateCarouselSlides } from "@/lib/ai/engine";
import { getRequestContext } from "@/lib/api/context";
import { withCharge } from "@/lib/billing/ledger";
import { clientKey, handler, parseBody } from "@/lib/api/server";
import { LINKEDIN_POST_LIMIT } from "@/lib/content/text";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

const bodySchema = z.object({
  post: z.string().trim().min(40, "Write or generate the post first, then turn it into slides.").max(LINKEDIN_POST_LIMIT * 2),
  slideCount: z.number().int().min(3).max(12).nullable().default(null),
  topic: z.string().trim().max(160).default(""),
  avoidPhrases: z.array(z.string().trim().max(60)).max(40).default([]),
});

/** Write carousel slides from a finished post. */
export const POST = handler(async (request: Request) => {
  const ctx = await getRequestContext();
  rateLimit(`carousel:${clientKey(request, ctx.userId)}`, { limit: 15, windowMs: 60_000 });
  const input = await parseBody(request, bodySchema);
  // Each AI carousel counts once: free allowance first, then credits. Refunded if it fails.
  const slides = await withCharge(ctx.userId, "carousel", () => generateCarouselSlides({ ...input, signal: request.signal }));
  return NextResponse.json({ slides });
});
