import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestContext } from "@/lib/api/context";
import { ApiError } from "@/lib/api/errors";
import { clientKey, handler, jsonError, parseBody } from "@/lib/api/server";
import { linkedInEnv } from "@/lib/config";
import { countCharacters, LINKEDIN_POST_LIMIT } from "@/lib/content/text";
import { recordPublished } from "@/lib/data/supabase-repo";
import { imageSchema, MAX_IMAGES } from "@/lib/validations/draft";
import { createPost, type ImageUpload } from "@/lib/linkedin/client";
import { decodePdfDataUrl, decodeImageDataUrl } from "@/lib/linkedin/media";
import { getLinkedInAccount } from "@/lib/linkedin/account";
import { rateLimit } from "@/lib/rate-limit";
import type { PublishedPost } from "@/types";

/** ~11 MB PDF; the proxy body limit is 16 MB. */
const MAX_DOCUMENT_DATA_URL = 15_000_000;

const bodySchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "There's nothing to publish yet.")
    .refine((v) => countCharacters(v) <= LINKEDIN_POST_LIMIT, `LinkedIn posts can be at most ${LINKEDIN_POST_LIMIT} characters.`),
  draftId: z.string().max(64).nullable().optional(),
  /** Photos to attach, in display order. Uploaded to LinkedIn before the post is created. */
  images: z.array(imageSchema).max(MAX_IMAGES, `Up to ${MAX_IMAGES} images`).optional(),
  /** A carousel as a PDF data URL. Sent instead of images. */
  document: z
    .object({
      title: z.string().trim().min(1).max(200),
      dataUrl: z.string().max(MAX_DOCUMENT_DATA_URL, "This carousel is too large. Use fewer slides or simpler photos."),
    })
    .optional(),
  /** Explicit opt-in to a simulated publish. Only honoured when LinkedIn is not configured. */
  simulate: z.boolean().optional(),
  /** The user ticked the confirmation in the publish dialog. */
  confirmed: z.literal(true, { message: "Please confirm before publishing." }),
});

/** Errors from LinkedIn itself are recorded in post history; setup problems are not. */
const RECORDABLE = new Set(["LINKEDIN_ERROR", "LINKEDIN_DUPLICATE", "LINKEDIN_PERMISSION", "LINKEDIN_RATE_LIMITED", "NETWORK_ERROR"]);

// Uploading several photos to LinkedIn can take a while.
export const maxDuration = 60;

export const POST = handler(async (request: Request) => {
  const ctx = await getRequestContext();
  rateLimit(`publish:${clientKey(request, ctx.userId)}`, { limit: 5, windowMs: 60_000 });
  const { content, draftId, simulate, images = [], document } = await parseBody(request, bodySchema);
  if (document && images.length) throw new ApiError(422, "VALIDATION_FAILED", "A post can include a carousel or photos, not both.");
  const pdf = document ? decodePdfDataUrl(document.dataUrl) : null;
  if (document && !pdf) throw new ApiError(422, "VALIDATION_FAILED", "The carousel file isn't a valid PDF. Export it again.");
  const uploads: ImageUpload[] = images.map((image) => {
    const decoded = decodeImageDataUrl(image.dataUrl);
    if (!decoded) throw new ApiError(422, "VALIDATION_FAILED", `${image.name || "A photo"} can't be posted to LinkedIn. Use a JPEG, PNG or GIF.`);
    return decoded;
  });
  const env = linkedInEnv();
  // Local-mode draft ids aren't database ids; only pass real UUIDs to Supabase.
  const dbDraftId = draftId && z.uuid().safeParse(draftId).success ? draftId : null;

  const record = async (post: Omit<PublishedPost, "id" | "publishedAt">): Promise<PublishedPost> => {
    if (ctx.mode === "supabase") return recordPublished(ctx.supabase, ctx.userId, { ...post, draftId: dbDraftId });
    // Local mode: the browser stores history; return the record for it to save.
    return { ...post, id: crypto.randomUUID(), publishedAt: new Date().toISOString() };
  };

  if (!env.configured) {
    if (!simulate) {
      throw new ApiError(503, "NOT_CONFIGURED", `LinkedIn publishing isn't configured. Missing: ${env.missing.join(", ")}.`);
    }
    const post = await record({ draftId: draftId ?? null, linkedinPostId: null, postUrl: null, content, status: "simulated", error: null });
    return NextResponse.json({ post });
  }
  if (simulate) {
    throw new ApiError(400, "BAD_REQUEST", "LinkedIn is configured, so simulated publishing is disabled.");
  }

  const account = await getLinkedInAccount(ctx.userId);
  if (!account) {
    throw new ApiError(409, "LINKEDIN_NOT_CONNECTED", "Connect your LinkedIn account before publishing.");
  }
  if (!account.accessToken || !account.canPost) {
    throw new ApiError(
      401,
      "LINKEDIN_TOKEN_EXPIRED",
      "LinkedIn hasn't given this app permission to post yet. Reconnect LinkedIn to grant it.",
    );
  }

  try {
    const created = await createPost({
      accessToken: account.accessToken,
      memberId: account.memberId,
      text: content,
      images: uploads,
      document: pdf && document ? { bytes: pdf, title: document.title } : undefined,
    });
    const post = await record({
      draftId: draftId ?? null,
      linkedinPostId: created.urn || null,
      postUrl: created.url,
      content,
      status: "published",
      error: null,
    });
    return NextResponse.json({ post });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;

    let failed: PublishedPost | undefined;
    if (RECORDABLE.has(error.code)) {
      failed = await record({ draftId: draftId ?? null, linkedinPostId: null, postUrl: null, content, status: "failed", error: error.message }).catch(
        () => undefined,
      );
    }
    return jsonError(new ApiError(error.status, error.code, error.message, failed ? { post: failed } : undefined));
  }
});
