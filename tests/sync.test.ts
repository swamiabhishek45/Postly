import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { DEFAULT_SETTINGS } from "@/lib/data/defaults";
import type { DataStore } from "@/lib/store";
import { createSyncEngine } from "@/lib/sync/engine";
import { emptyPostForm } from "@/lib/validations/post-form";
import type { Draft, DraftSummary } from "@/types";

function draft(id: string, overrides: Partial<Draft> = {}): Draft {
  return {
    id,
    title: `Draft ${id}`,
    eventName: "",
    formData: emptyPostForm(),
    generatedVariations: [],
    centralMessage: "",
    selectedVariation: null,
    finalContent: "",
    images: [],
    carousel: null,
    status: "draft",
    scheduledAt: null,
    scheduleError: null,
    generatedAt: null,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}

const summary = ({ images, carousel: _c, ...d }: Draft): DraftSummary => ({ ...d, imageCount: images.length });

function fakeBase(drafts: Draft[]): DataStore & { calls: string[] } {
  const db = new Map(drafts.map((d) => [d.id, d]));
  const calls: string[] = [];
  return {
    mode: "supabase",
    calls,
    async listDrafts() {
      calls.push("listDrafts");
      return [...db.values()].map(summary);
    },
    async getDraft(id) {
      calls.push(`getDraft:${id}`);
      const d = db.get(id);
      if (!d) throw new ApiError(404, "NOT_FOUND", "gone");
      return d;
    },
    async createDraft(input) {
      const d = draft(`new-${db.size}`, { ...input, updatedAt: new Date().toISOString() } as Partial<Draft>);
      db.set(d.id, d);
      return d;
    },
    async updateDraft(id, input) {
      calls.push(`updateDraft:${id}`);
      const d = { ...db.get(id)!, ...input, updatedAt: "2026-11-02T00:00:00.000Z" } as Draft;
      db.set(id, d);
      return d;
    },
    async deleteDraft(id) {
      calls.push(`deleteDraft:${id}`);
      db.delete(id);
    },
    async duplicateDraft(id) {
      return this.createDraft({ ...db.get(id)! });
    },
    async scheduleDraft(id, { scheduledAt }) {
      const d = { ...db.get(id)!, status: "scheduled" as const, scheduledAt };
      db.set(id, d);
      return d;
    },
    async unscheduleDraft(id) {
      const d = { ...db.get(id)!, status: "draft" as const, scheduledAt: null };
      db.set(id, d);
      return d;
    },
    async listPublished() {
      return [];
    },
    async addPublished() {},
    async deletePublished(id) {
      calls.push(`deletePublished:${id}`);
      return { draftId: "a" };
    },
    async getSettings() {
      return DEFAULT_SETTINGS;
    },
    async saveSettings(s) {
      return s;
    },
  };
}

function seeded(drafts: Draft[], base = fakeBase(drafts)) {
  const engine = createSyncEngine(base, {
    namespace: "test",
    initial: { drafts: drafts.map(summary), published: [], settings: DEFAULT_SETTINGS },
  });
  return { engine, base };
}

describe("sync engine", () => {
  it("serves seeded lists without a network call", async () => {
    const { engine, base } = seeded([draft("a"), draft("b")]);
    expect(engine.getSnapshot().drafts?.map((d) => d.id)).toEqual(["a", "b"]);
    await engine.store.listDrafts();
    expect(base.calls).not.toContain("listDrafts"); // throttled: seeded data is fresh
  });

  it("applies edits locally before the server answers, and notifies subscribers", async () => {
    const { engine } = seeded([draft("a")]);
    const listener = vi.fn();
    engine.subscribe(listener);
    const pending = engine.store.updateDraft("a", { title: "Renamed" });
    expect(engine.getSnapshot().drafts?.[0]?.title).toBe("Renamed");
    expect(listener).toHaveBeenCalled();
    await pending;
    expect(engine.getSnapshot().drafts?.[0]?.updatedAt).toBe("2026-11-02T00:00:00.000Z");
  });

  it("rolls an edit back when the server refuses it", async () => {
    const base = fakeBase([draft("a")]);
    base.updateDraft = async () => {
      throw new ApiError(422, "VALIDATION_FAILED", "nope");
    };
    const { engine } = seeded([draft("a")], base);
    await expect(engine.store.updateDraft("a", { title: "Bad" })).rejects.toThrow("nope");
    expect(engine.getSnapshot().drafts?.[0]?.title).toBe("Draft a");
  });

  it("caches full drafts and refetches only when the list is newer", async () => {
    const { engine, base } = seeded([draft("a")]);
    await engine.store.getDraft("a");
    await engine.store.getDraft("a");
    expect(base.calls.filter((c) => c === "getDraft:a")).toHaveLength(1);
  });

  it("reorders an edited draft to the top", async () => {
    const { engine } = seeded([draft("a"), draft("b")]);
    await engine.store.updateDraft("b", { title: "Edited" });
    expect(engine.getSnapshot().drafts?.map((d) => d.id)).toEqual(["b", "a"]);
  });

  it("delays a delete so it can be undone", async () => {
    vi.useFakeTimers();
    try {
      const { engine, base } = seeded([draft("a"), draft("b")]);
      const { undo } = engine.deleteWithUndo("a", 1000);
      expect(engine.getSnapshot().drafts?.map((d) => d.id)).toEqual(["b"]);
      undo();
      expect(engine.getSnapshot().drafts?.map((d) => d.id)).toEqual(["a", "b"]);
      await vi.advanceTimersByTimeAsync(2000);
      expect(base.calls).not.toContain("deleteDraft:a");

      const second = engine.deleteWithUndo("b", 1000);
      await vi.advanceTimersByTimeAsync(1000);
      await second.committed;
      expect(base.calls).toContain("deleteDraft:b");
    } finally {
      vi.useRealTimers();
    }
  });

  it("schedules optimistically and records publishes on the draft", async () => {
    const { engine } = seeded([draft("a")]);
    const pending = engine.store.scheduleDraft("a", { scheduledAt: "2026-12-01T09:00:00.000Z" });
    expect(engine.getSnapshot().drafts?.[0]?.status).toBe("scheduled");
    await pending;
    await engine.store.addPublished({
      id: "p1",
      draftId: "a",
      linkedinPostId: null,
      postUrl: null,
      content: "x",
      status: "published",
      error: null,
      publishedAt: "2026-12-01T09:00:00.000Z",
    });
    expect(engine.getSnapshot().drafts?.[0]?.status).toBe("published");
    expect(engine.getSnapshot().published).toHaveLength(1);
  });

  it("deletes a publish record together with its published draft", async () => {
    const { engine, base } = seeded([draft("a"), draft("b")]);
    await engine.store.addPublished({
      id: "p1",
      draftId: "a",
      linkedinPostId: null,
      postUrl: null,
      content: "x",
      status: "published",
      error: null,
      publishedAt: "2026-12-01T09:00:00.000Z",
    });
    const pending = engine.store.deletePublished("p1");
    expect(engine.getSnapshot().published).toHaveLength(0);
    expect(engine.getSnapshot().drafts?.map((d) => d.id)).toEqual(["b"]);
    await pending;
    expect(base.calls).toContain("deletePublished:p1");
  });

  it("restores the record and draft when the delete fails", async () => {
    const base = fakeBase([draft("a")]);
    base.deletePublished = async () => {
      throw new ApiError(500, "DATABASE_ERROR", "down");
    };
    const { engine } = seeded([draft("a")], base);
    await engine.store.addPublished({
      id: "p1",
      draftId: "a",
      linkedinPostId: null,
      postUrl: null,
      content: "x",
      status: "published",
      error: null,
      publishedAt: "2026-12-01T09:00:00.000Z",
    });
    await expect(engine.store.deletePublished("p1")).rejects.toThrow("down");
    expect(engine.getSnapshot().published).toHaveLength(1);
    expect(engine.getSnapshot().drafts?.map((d) => d.id)).toEqual(["a"]);
  });
});
