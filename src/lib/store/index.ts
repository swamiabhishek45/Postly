"use client";

import { apiFetch } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { DEFAULT_SETTINGS, DEFAULT_WRITING, draftTitle } from "@/lib/data/defaults";
import { emptyPostForm, hydratePostForm } from "@/lib/validations/post-form";
import type { Draft, DraftInput, DraftSummary, PublishedPost, UserSettings } from "@/types";

/**
 * One interface over two storage backends:
 *  - "supabase": route handlers + Postgres (RLS), available across devices.
 *  - "local": this browser's localStorage, used when Supabase isn't configured.
 */
export interface DataStore {
  mode: "supabase" | "local";
  listDrafts(): Promise<DraftSummary[]>;
  getDraft(id: string): Promise<Draft>;
  createDraft(input: DraftInput): Promise<Draft>;
  updateDraft(id: string, input: DraftInput): Promise<Draft>;
  deleteDraft(id: string): Promise<void>;
  duplicateDraft(id: string): Promise<Draft>;
  /** Publish automatically at `scheduledAt` (ISO). `content` defaults to the draft's saved text. */
  scheduleDraft(id: string, schedule: { scheduledAt: string; content?: string }): Promise<Draft>;
  unscheduleDraft(id: string): Promise<Draft>;
  listPublished(): Promise<PublishedPost[]>;
  /** Persist a publish record returned by /api/publish. The server already does this in Supabase mode. */
  addPublished(post: PublishedPost): Promise<void>;
  /** Remove a publish record (and its published draft) from Postly; the post stays on LinkedIn. Returns the draft removed with it. */
  deletePublished(id: string): Promise<{ draftId: string | null }>;
  getSettings(): Promise<UserSettings>;
  saveSettings(settings: UserSettings): Promise<UserSettings>;
}

export function createRemoteStore(): DataStore {
  return {
    mode: "supabase",
    listDrafts: () => apiFetch("/api/drafts", { cache: "no-store" }),
    getDraft: (id) => apiFetch(`/api/drafts/${id}`, { cache: "no-store" }),
    createDraft: (input) => apiFetch("/api/drafts", { method: "POST", json: input }),
    updateDraft: (id, input) => apiFetch(`/api/drafts/${id}`, { method: "PATCH", json: input }),
    deleteDraft: (id) => apiFetch(`/api/drafts/${id}`, { method: "DELETE" }),
    duplicateDraft: (id) => apiFetch(`/api/drafts/${id}/duplicate`, { method: "POST" }),
    scheduleDraft: (id, schedule) => apiFetch(`/api/drafts/${id}/schedule`, { method: "PUT", json: schedule }),
    unscheduleDraft: (id) => apiFetch(`/api/drafts/${id}/schedule`, { method: "DELETE" }),
    listPublished: () => apiFetch("/api/published", { cache: "no-store" }),
    addPublished: async () => {},
    deletePublished: (id) => apiFetch(`/api/published/${id}`, { method: "DELETE" }),
    getSettings: () => apiFetch("/api/settings", { cache: "no-store" }),
    saveSettings: (settings) => apiFetch("/api/settings", { method: "PUT", json: settings }),
  };
}

const KEYS = {
  drafts: "content-studio:drafts",
  published: "content-studio:published",
  settings: "content-studio:settings",
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    if (error instanceof DOMException && (error.name === "QuotaExceededError" || error.code === 22)) {
      throw new ApiError(
        507,
        "DATABASE_ERROR",
        "Your browser's storage is full. Remove some photos or delete old drafts, or connect Supabase for cloud storage.",
      );
    }
    throw new ApiError(500, "DATABASE_ERROR", "Couldn't save to browser storage.");
  }
}

function notFound(): never {
  throw new ApiError(404, "NOT_FOUND", "This draft doesn't exist or was deleted.");
}

function summarize({ images, carousel: _carousel, ...draft }: Draft): DraftSummary {
  return { ...draft, imageCount: images.length };
}

export function createLocalStore(): DataStore {
  const drafts = () =>
    read<Draft[]>(KEYS.drafts, []).map((d) => ({
      ...d,
      scheduledAt: d.scheduledAt ?? null,
      scheduleError: d.scheduleError ?? null,
      carousel: d.carousel ?? null,
      formData: hydratePostForm(d.formData),
    }));
  const saveDrafts = (list: Draft[]) => write(KEYS.drafts, list);

  const store: DataStore = {
    mode: "local",
    async listDrafts() {
      return drafts()
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(summarize);
    },
    async getDraft(id) {
      return drafts().find((d) => d.id === id) ?? notFound();
    },
    async createDraft(input) {
      const now = new Date().toISOString();
      const draft: Draft = {
        id: crypto.randomUUID(),
        title: input.title || draftTitle(input.eventName ?? ""),
        eventName: input.eventName ?? "",
        formData: input.formData ?? emptyPostForm(),
        generatedVariations: input.generatedVariations ?? [],
        centralMessage: input.centralMessage ?? "",
        selectedVariation: input.selectedVariation ?? null,
        finalContent: input.finalContent ?? "",
        images: input.images ?? [],
        carousel: input.carousel ?? null,
        status: input.status ?? "draft",
        scheduledAt: null,
        scheduleError: null,
        generatedAt: input.generatedAt ?? null,
        createdAt: now,
        updatedAt: now,
      };
      saveDrafts([draft, ...drafts()]);
      return draft;
    },
    async updateDraft(id, input) {
      const list = drafts();
      const index = list.findIndex((d) => d.id === id);
      if (index === -1) notFound();
      const defined = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
      const updated: Draft = { ...list[index]!, ...defined, updatedAt: new Date().toISOString() };
      list[index] = updated;
      saveDrafts(list);
      return updated;
    },
    async deleteDraft(id) {
      const list = drafts();
      if (!list.some((d) => d.id === id)) notFound();
      saveDrafts(list.filter((d) => d.id !== id));
    },
    async duplicateDraft(id) {
      const source = await store.getDraft(id);
      return store.createDraft({
        ...source,
        title: `${source.title} (copy)`,
        status: "draft",
      });
    },
    async scheduleDraft() {
      throw new ApiError(
        503,
        "NOT_CONFIGURED",
        "Scheduling needs Supabase: drafts in local mode live in this browser, where the server can't publish them while you're away.",
      );
    },
    async unscheduleDraft(id) {
      return store.updateDraft(id, { status: "draft" });
    },
    async listPublished() {
      return read<PublishedPost[]>(KEYS.published, []).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    },
    async addPublished(post) {
      write(KEYS.published, [post, ...read<PublishedPost[]>(KEYS.published, [])].slice(0, 200));
      if (post.draftId && post.status === "published") {
        await store.updateDraft(post.draftId, { status: "published" }).catch(() => undefined);
      }
    },
    async deletePublished(id) {
      const list = read<PublishedPost[]>(KEYS.published, []);
      const post = list.find((p) => p.id === id);
      if (!post) notFound();
      write(KEYS.published, list.filter((p) => p.id !== id));
      if (!post.draftId || post.status === "failed") return { draftId: null };
      const draft = drafts().find((d) => d.id === post.draftId);
      if (draft?.status !== "published") return { draftId: null };
      await store.deleteDraft(draft.id);
      return { draftId: draft.id };
    },
    async getSettings() {
      const saved = read<Partial<UserSettings>>(KEYS.settings, {});
      return { ...DEFAULT_SETTINGS, ...saved, defaults: { ...DEFAULT_WRITING, ...saved.defaults } };
    },
    async saveSettings(settings) {
      write(KEYS.settings, settings);
      return settings;
    },
  };
  return store;
}
