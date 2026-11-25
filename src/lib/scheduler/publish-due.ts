import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPost, type ImageUpload } from "@/lib/linkedin/client";
import { decodeImageDataUrl } from "@/lib/linkedin/media";
import { getLinkedInAccount } from "@/lib/linkedin/account";
import type { EventImage } from "@/types";
import { scheduleContentProblem } from "./validate";

/** Posts claimed per run. A run every minute keeps up with far more than any one person schedules. */
const BATCH = 10;
/** A post still "publishing" after this long was interrupted (crash, deploy, timeout). */
const STUCK_AFTER_MS = 10 * 60_000;

export interface SchedulerRunResult {
  published: number;
  failed: number;
  recovered: number;
}

type ClaimedDraft = { id: string; user_id: string; final_content: string; images: EventImage[] | null };

/**
 * Publish every scheduled post whose time has come. Safe to run concurrently
 * (timer, cron, several instances): each draft is claimed with a conditional
 * update, so only one run can move it from "scheduled" to "publishing".
 */
export async function publishDueScheduledPosts(now = new Date()): Promise<SchedulerRunResult> {
  const db = createAdminClient();
  if (!db) throw new ApiError(503, "NOT_CONFIGURED", "Scheduled publishing isn't configured.");

  const result: SchedulerRunResult = { published: 0, failed: 0, recovered: 0 };
  result.recovered = await recoverStuck(db, now);

  const { data: due, error } = await db
    .from("drafts")
    .select("id")
    .eq("status", "scheduled")
    .lte("scheduled_at", now.toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(BATCH);
  if (error) throw new ApiError(500, "DATABASE_ERROR", `Couldn't load scheduled posts: ${error.message}`);

  for (const { id } of due ?? []) {
    const { data: claimed, error: claimError } = await db
      .from("drafts")
      .update({ status: "publishing", publishing_started_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "scheduled")
      .select("id, user_id, final_content, images")
      .maybeSingle();
    if (claimError) {
      console.error("[scheduler] couldn't claim draft", id, claimError.message);
      continue;
    }
    if (!claimed) continue; // Another run got it first, or it was cancelled.

    const outcome = await publishOne(db, claimed as ClaimedDraft);
    result[outcome] += 1;
  }
  return result;
}

async function publishOne(db: SupabaseClient, draft: ClaimedDraft): Promise<"published" | "failed"> {
  const content = draft.final_content ?? "";
  try {
    const contentProblem = scheduleContentProblem(content);
    if (contentProblem) throw new ApiError(422, "VALIDATION_FAILED", contentProblem);

    const uploads: ImageUpload[] = (draft.images ?? []).map((image) => {
      const decoded = decodeImageDataUrl(image.dataUrl);
      if (!decoded) {
        throw new ApiError(422, "VALIDATION_FAILED", `${image.name || "A photo"} can't be posted to LinkedIn. Use a JPEG, PNG or GIF.`);
      }
      return decoded;
    });

    const account = await getLinkedInAccount(draft.user_id);
    if (!account) throw new ApiError(409, "LINKEDIN_NOT_CONNECTED", "Your LinkedIn account isn't connected any more. Reconnect it and reschedule.");
    if (!account.accessToken || !account.canPost) {
      throw new ApiError(401, "LINKEDIN_TOKEN_EXPIRED", "LinkedIn didn't give permission to post. Reconnect LinkedIn in Settings and reschedule.");
    }

    const created = await createPost({ accessToken: account.accessToken, memberId: account.memberId, text: content, images: uploads });

    await db.from("published_posts").insert({
      user_id: draft.user_id,
      draft_id: draft.id,
      linkedin_post_id: created.urn || null,
      post_url: created.url,
      content,
      status: "published",
      error: null,
    });
    await db
      .from("drafts")
      .update({ status: "published", schedule_error: null, publishing_started_at: null })
      .eq("id", draft.id)
      .eq("user_id", draft.user_id);
    return "published";
  } catch (error) {
    const message =
      error instanceof ApiError ? error.message : "Something went wrong while publishing. Try rescheduling or publish it yourself.";
    if (!(error instanceof ApiError)) console.error("[scheduler] unexpected error publishing", draft.id, error);

    await db.from("published_posts").insert({
      user_id: draft.user_id,
      draft_id: draft.id,
      linkedin_post_id: null,
      post_url: null,
      content,
      status: "failed",
      error: message,
    });
    await db
      .from("drafts")
      .update({ status: "draft", schedule_error: message, publishing_started_at: null })
      .eq("id", draft.id)
      .eq("user_id", draft.user_id);
    return "failed";
  }
}

/**
 * A post stuck in "publishing" may or may not have reached LinkedIn, so it is
 * never retried automatically (that could post it twice). It goes back to the
 * user with an explanation.
 */
async function recoverStuck(db: SupabaseClient, now: Date): Promise<number> {
  const { data, error } = await db
    .from("drafts")
    .update({
      status: "draft",
      publishing_started_at: null,
      schedule_error: "Publishing was interrupted. Check your LinkedIn profile before rescheduling, in case it was posted.",
    })
    .eq("status", "publishing")
    .lt("publishing_started_at", new Date(now.getTime() - STUCK_AFTER_MS).toISOString())
    .select("id");
  if (error) throw new ApiError(500, "DATABASE_ERROR", `Couldn't check for interrupted posts: ${error.message}`);
  return data?.length ?? 0;
}
