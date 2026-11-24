import { NextResponse } from "next/server";
import { z } from "zod";
import { refinePost } from "@/lib/ai/engine";
import { REFINE_ACTION_KEYS } from "@/lib/ai/prompts";
import { getRequestContext } from "@/lib/api/context";
import { clientKey, handler, parseBody } from "@/lib/api/server";
import { LINKEDIN_POST_LIMIT } from "@/lib/content/text";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

const bodySchema = z.object({
  action: z.enum(REFINE_ACTION_KEYS),
  content: z
    .string()
    .trim()
    .min(20, "There isn't enough text to edit yet.")
    .max(LINKEDIN_POST_LIMIT * 2, "This post is too long to edit."),
  emojis: z.boolean(),
  hashtags: z.boolean(),
  avoidPhrases: z.array(z.string().trim().max(60)).max(40).default([]),
});

export const POST = handler(async (request: Request) => {
  const ctx = await getRequestContext();
  rateLimit(`refine:${clientKey(request, ctx.userId)}`, { limit: 30, windowMs: 60_000 });
  const input = await parseBody(request, bodySchema);
  const content = await refinePost({ ...input, signal: request.signal });
  return NextResponse.json({ content });
});
