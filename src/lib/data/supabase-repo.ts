import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import { databaseError } from "@/lib/supabase/errors";
import { hydratePostForm } from "@/lib/validations/post-form";
import type { Draft, DraftInput, DraftSummary, PublishedPost, UserSettings } from "@/types";
import { DEFAULT_SETTINGS, DEFAULT_WRITING, draftTitle } from "./defaults";

/**
 * Supabase-backed data access. Every function receives the user-scoped client,
 * so Row Level Security enforces ownership in addition to the explicit filters.
 */

const SUMMARY_COLUMNS =
  "id, title, event_name, form_data, generated_variations, central_message, selected_variation, final_content, image_count, status, scheduled_at, schedule_error, generated_at, created_at, updated_at";

type DraftRow = {
  id: string;
  title: string;
  event_name: string;
  form_data: unknown;
  generated_variations: Draft["generatedVariations"] | null;
  central_message: string | null;
  selected_variation: Draft["selectedVariation"];
  final_content: string;
  images?: Draft["images"] | null;
  carousel?: Draft["carousel"];
  image_count?: number | null;
  status: Draft["status"];
  scheduled_at?: string | null;
  schedule_error?: string | null;
  generated_at: string | null;
  created_at: string;
  updated_at: string;
};

const dbError = databaseError;

function toSummary(row: DraftRow): DraftSummary {
  return {
    id: row.id,
    title: row.title,
    eventName: row.event_name,
    formData: hydratePostForm(row.form_data),
    generatedVariations: row.generated_variations ?? [],
    centralMessage: row.central_message ?? "",
    selectedVariation: row.selected_variation,
    finalContent: row.final_content,
    imageCount: row.image_count ?? row.images?.length ?? 0,
    status: row.status,
    scheduledAt: row.scheduled_at ?? null,
    scheduleError: row.schedule_error ?? null,
    generatedAt: row.generated_at ? new Date(row.generated_at).toISOString() : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toDraft(row: DraftRow): Draft {
  const { imageCount: _ignored, ...summary } = toSummary(row);
  return { ...summary, images: row.images ?? [], carousel: row.carousel ?? null };
}

const DRAFT_COLUMNS = `${SUMMARY_COLUMNS}, images, carousel`;

function toRow(input: DraftInput) {
  const row: Record<string, unknown> = {};
  if (input.title !== undefined) row.title = input.title || "Untitled draft";
  if (input.eventName !== undefined) row.event_name = input.eventName;
  if (input.formData !== undefined) row.form_data = input.formData;
  if (input.generatedVariations !== undefined) row.generated_variations = input.generatedVariations;
  if (input.centralMessage !== undefined) row.central_message = input.centralMessage;
  if (input.selectedVariation !== undefined) row.selected_variation = input.selectedVariation;
  if (input.finalContent !== undefined) row.final_content = input.finalContent;
  if (input.images !== undefined) {
    row.images = input.images;
    row.image_count = input.images.length;
  }
  if (input.carousel !== undefined) row.carousel = input.carousel;
  if (input.status !== undefined) row.status = input.status;
  if (input.generatedAt !== undefined) row.generated_at = input.generatedAt;
  return row;
}

export async function listDrafts(supabase: SupabaseClient, userId: string): Promise<DraftSummary[]> {
  const { data, error } = await supabase
    .from("drafts")
    .select(SUMMARY_COLUMNS)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) dbError("load your drafts", error);
  return (data as DraftRow[]).map(toSummary);
}

export async function getDraft(supabase: SupabaseClient, userId: string, id: string): Promise<Draft> {
  const { data, error } = await supabase
    .from("drafts")
    .select(DRAFT_COLUMNS)
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) dbError("load this draft", error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "This draft doesn't exist or was deleted.");
  return toDraft(data as DraftRow);
}

export async function createDraft(supabase: SupabaseClient, userId: string, input: DraftInput): Promise<Draft> {
  const row = toRow({ ...input, title: input.title ?? draftTitle(input.eventName ?? "") });
  const { data, error } = await supabase
    .from("drafts")
    .insert({ ...row, user_id: userId })
    .select(DRAFT_COLUMNS)
    .single();
  if (error) dbError("save this draft", error);
  return toDraft(data as DraftRow);
}

export async function updateDraft(supabase: SupabaseClient, userId: string, id: string, input: DraftInput): Promise<Draft> {
  const { data, error } = await supabase
    .from("drafts")
    .update(toRow(input))
    .eq("user_id", userId)
    .eq("id", id)
    .select(DRAFT_COLUMNS)
    .maybeSingle();
  if (error) dbError("save this draft", error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "This draft doesn't exist or was deleted.");
  return toDraft(data as DraftRow);
}

export async function deleteDraft(supabase: SupabaseClient, userId: string, id: string) {
  const { error, count } = await supabase.from("drafts").delete({ count: "exact" }).eq("user_id", userId).eq("id", id);
  if (error) dbError("delete this draft", error);
  if (!count) throw new ApiError(404, "NOT_FOUND", "This draft doesn't exist or was already deleted.");
}

export async function duplicateDraft(supabase: SupabaseClient, userId: string, id: string): Promise<Draft> {
  const source = await getDraft(supabase, userId, id);
  return createDraft(supabase, userId, {
    title: `${source.title} (copy)`.slice(0, 160),
    eventName: source.eventName,
    formData: source.formData,
    generatedVariations: source.generatedVariations,
    centralMessage: source.centralMessage,
    selectedVariation: source.selectedVariation,
    finalContent: source.finalContent,
    images: source.images,
    carousel: source.carousel,
    status: "draft",
    generatedAt: source.generatedAt,
  });
}

/**
 * Schedule (or reschedule) a draft. The caller has already validated the time,
 * the content and the LinkedIn connection. The text to post is stored as
 * `final_content`, which later saves keep up to date.
 */
export async function scheduleDraft(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  schedule: { scheduledAt: string; content: string },
): Promise<Draft> {
  const { data, error } = await supabase
    .from("drafts")
    .update({ status: "scheduled", scheduled_at: schedule.scheduledAt, final_content: schedule.content, schedule_error: null })
    .eq("user_id", userId)
    .eq("id", id)
    .in("status", ["draft", "scheduled"])
    .select(DRAFT_COLUMNS)
    .maybeSingle();
  if (error) dbError("schedule this post", error);
  if (!data) throw new ApiError(409, "CONFLICT", "This post is already publishing or was published, so it can't be rescheduled.");
  return toDraft(data as DraftRow);
}

/** Cancel a schedule. Only a post that hasn't started publishing can be cancelled. */
export async function unscheduleDraft(supabase: SupabaseClient, userId: string, id: string): Promise<Draft> {
  const { data, error } = await supabase
    .from("drafts")
    .update({ status: "draft", scheduled_at: null, schedule_error: null })
    .eq("user_id", userId)
    .eq("id", id)
    .in("status", ["draft", "scheduled"])
    .select(DRAFT_COLUMNS)
    .maybeSingle();
  if (error) dbError("cancel this schedule", error);
  if (!data) throw new ApiError(409, "CONFLICT", "This post is already publishing or was published.");
  return toDraft(data as DraftRow);
}

type PublishedRow = {
  id: string;
  draft_id: string | null;
  linkedin_post_id: string | null;
  post_url: string | null;
  content: string;
  status: PublishedPost["status"];
  error: string | null;
  published_at: string;
};

function toPublished(row: PublishedRow): PublishedPost {
  return {
    id: row.id,
    draftId: row.draft_id,
    linkedinPostId: row.linkedin_post_id,
    postUrl: row.post_url,
    content: row.content,
    status: row.status,
    error: row.error,
    publishedAt: row.published_at,
  };
}

export async function listPublished(supabase: SupabaseClient, userId: string): Promise<PublishedPost[]> {
  const { data, error } = await supabase
    .from("published_posts")
    .select("*")
    .eq("user_id", userId)
    .order("published_at", { ascending: false })
    .limit(200);
  if (error) dbError("load your post history", error);
  return (data as PublishedRow[]).map(toPublished);
}

/**
 * Deletes a publish record. When it was a successful publish, its draft (status
 * "published", hidden from Drafts) goes too, so nothing is left orphaned.
 * Returns the id of the draft removed with it, if any.
 */
export async function deletePublished(supabase: SupabaseClient, userId: string, id: string): Promise<{ draftId: string | null }> {
  const { data, error } = await supabase
    .from("published_posts")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("draft_id, status")
    .maybeSingle();
  if (error) dbError("delete this post", error);
  if (!data) throw new ApiError(404, "NOT_FOUND", "This post doesn't exist or was already deleted.");
  const row = data as { draft_id: string | null; status: PublishedPost["status"] };
  if (!row.draft_id || row.status === "failed") return { draftId: null };
  const { data: removed, error: draftError } = await supabase
    .from("drafts")
    .delete()
    .eq("user_id", userId)
    .eq("id", row.draft_id)
    .eq("status", "published")
    .select("id");
  if (draftError) dbError("delete this post's draft", draftError);
  return { draftId: removed?.length ? row.draft_id : null };
}

export async function recordPublished(
  supabase: SupabaseClient,
  userId: string,
  post: Omit<PublishedPost, "id" | "publishedAt">,
): Promise<PublishedPost> {
  // Only link drafts that belong to this user (and still exist).
  let draftId = post.draftId;
  if (draftId) {
    const { data } = await supabase.from("drafts").select("id").eq("id", draftId).eq("user_id", userId).maybeSingle();
    if (!data) draftId = null;
  }
  const { data, error } = await supabase
    .from("published_posts")
    .insert({
      user_id: userId,
      draft_id: draftId,
      linkedin_post_id: post.linkedinPostId,
      post_url: post.postUrl,
      content: post.content,
      status: post.status,
      error: post.error,
    })
    .select("*")
    .single();
  if (error) dbError("record this post", error);

  if (draftId && post.status === "published") {
    await supabase.from("drafts").update({ status: "published" }).eq("id", draftId).eq("user_id", userId);
  }
  return toPublished(data as PublishedRow);
}

export async function getSettings(supabase: SupabaseClient, userId: string): Promise<UserSettings> {
  const { data, error } = await supabase
    .from("users")
    .select("name, headline, avatar_url, preferences")
    .eq("id", userId)
    .maybeSingle();
  if (error) dbError("load your settings", error);
  if (!data) return DEFAULT_SETTINGS;
  return {
    displayName: data.name ?? "",
    headline: data.headline ?? "",
    avatarUrl: data.avatar_url ?? "",
    defaults: { ...DEFAULT_WRITING, ...((data.preferences as object | null) ?? {}) },
  };
}

export async function saveSettings(
  supabase: SupabaseClient,
  user: { id: string; email: string | null },
  settings: UserSettings,
): Promise<UserSettings> {
  const { error } = await supabase.from("users").upsert(
    {
      id: user.id,
      email: user.email,
      name: settings.displayName,
      headline: settings.headline,
      avatar_url: settings.avatarUrl,
      preferences: settings.defaults,
    },
    { onConflict: "id" },
  );
  if (error) dbError("save your settings", error);
  return settings;
}
