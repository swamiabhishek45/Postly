import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSupabase } from "@/lib/api/context";
import { ApiError } from "@/lib/api/errors";
import { clientKey, handler, parseBody } from "@/lib/api/server";
import { linkedInEnv, schedulerEnv } from "@/lib/config";
import { getDraft, scheduleDraft, unscheduleDraft } from "@/lib/data/supabase-repo";
import { getLinkedInAccount } from "@/lib/linkedin/account";
import { decodeImageDataUrl } from "@/lib/linkedin/media";
import { rateLimit } from "@/lib/rate-limit";
import { scheduleContentProblem, scheduleTimeProblem } from "@/lib/scheduler/validate";

const bodySchema = z.object({
  scheduledAt: z.iso.datetime({ offset: true }),
  /** The text to post. Defaults to the draft's saved final content. */
  content: z.string().max(10_000).optional(),
});

async function draftId(ctx: RouteContext<"/api/drafts/[id]/schedule">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, "NOT_FOUND", "This draft doesn't exist.");
  return id;
}

/** Schedule or reschedule a draft to publish automatically. */
export const PUT = handler(async (request: Request, ctx: RouteContext<"/api/drafts/[id]/schedule">) => {
  const { supabase, userId } = await requireSupabase();
  rateLimit(`schedule:${clientKey(request, userId)}`, { limit: 20, windowMs: 60_000 });
  const id = await draftId(ctx);
  const body = await parseBody(request, bodySchema);

  const scheduler = schedulerEnv();
  if (!scheduler.configured) {
    throw new ApiError(503, "NOT_CONFIGURED", `Scheduled publishing isn't configured. Missing: ${scheduler.missing.join(", ")}.`);
  }
  const linkedin = linkedInEnv();
  if (!linkedin.configured) {
    throw new ApiError(503, "NOT_CONFIGURED", `LinkedIn publishing isn't configured. Missing: ${linkedin.missing.join(", ")}.`);
  }

  const timeProblem = scheduleTimeProblem(new Date(body.scheduledAt));
  if (timeProblem) throw new ApiError(422, "VALIDATION_FAILED", timeProblem);

  const draft = await getDraft(supabase, userId, id);
  if (draft.status === "published" || draft.status === "publishing") {
    throw new ApiError(409, "CONFLICT", "This post was already published. Duplicate the draft to post it again.");
  }
  const content = body.content ?? draft.finalContent;
  const contentProblem = scheduleContentProblem(content);
  if (contentProblem) throw new ApiError(422, "VALIDATION_FAILED", contentProblem);
  for (const image of draft.images) {
    if (!decodeImageDataUrl(image.dataUrl)) {
      throw new ApiError(422, "VALIDATION_FAILED", `${image.name || "A photo"} can't be posted to LinkedIn. Use a JPEG, PNG or GIF.`);
    }
  }

  // Check now, while the user is here to fix it, rather than failing at the scheduled time.
  const account = await getLinkedInAccount(userId);
  if (!account) throw new ApiError(409, "LINKEDIN_NOT_CONNECTED", "Connect your LinkedIn account before scheduling.");
  if (!account.accessToken || !account.canPost) {
    throw new ApiError(401, "LINKEDIN_TOKEN_EXPIRED", "LinkedIn hasn't given this app permission to post yet. Reconnect LinkedIn to grant it.");
  }

  const scheduledAt = new Date(body.scheduledAt).toISOString();
  return NextResponse.json(await scheduleDraft(supabase, userId, id, { scheduledAt, content }));
});

/** Cancel the schedule; the draft stays as a normal draft. */
export const DELETE = handler(async (_request: Request, ctx: RouteContext<"/api/drafts/[id]/schedule">) => {
  const { supabase, userId } = await requireSupabase();
  return NextResponse.json(await unscheduleDraft(supabase, userId, await draftId(ctx)));
});
