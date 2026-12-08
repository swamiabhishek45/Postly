import { errorMessage } from "@/lib/api/client";
import type { DataStore } from "@/lib/store";
import type { Draft, DraftInput, DraftSummary, PublishedPost, UserSettings } from "@/types";

/**
 * The sync engine keeps one copy of the user's data in the browser and keeps it in
 * step with the server. Pages read that copy, so moving between pages never waits
 * on the network:
 *
 *  - It starts from data the server rendered into the page (or from the on-device
 *    cache), so the first paint already has the user's drafts.
 *  - It refreshes in the background when the tab regains focus, comes back online,
 *    and every minute while visible.
 *  - Edits, deletes and scheduling change the local copy first, then the server;
 *    if the server refuses, the change is rolled back and the error is rethrown
 *    for the caller to show.
 *  - Full drafts (with photos) are cached on the device and fetched ahead of time,
 *    so opening a draft is instant too.
 *
 * `engine.store` implements the same DataStore interface as the backends, so any
 * existing code that writes through it updates every page at once.
 */

export interface SyncStatus {
  online: boolean;
  /** A write is on its way to the server. */
  saving: boolean;
  /** A background refresh is running. */
  syncing: boolean;
  /** The last refresh failed; the data shown may be out of date. */
  error: string | null;
  lastSyncedAt: number | null;
}

export interface SyncSnapshot {
  drafts: DraftSummary[] | undefined;
  published: PublishedPost[] | undefined;
  settings: UserSettings | undefined;
  status: SyncStatus;
}

export interface InitialData {
  drafts?: DraftSummary[];
  published?: PublishedPost[];
  settings?: UserSettings;
}

/** Where the engine keeps its device copy. IndexedDB in the browser, a Map in tests. */
export interface SyncCache {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

export interface SyncEngine {
  store: DataStore;
  subscribe(listener: () => void): () => void;
  getSnapshot(): SyncSnapshot;
  /**
   * What the server render (and the hydrating client render) sees: settings only.
   * Dates in drafts are shown in the viewer's timezone, which the server doesn't
   * know, so lists appear right after hydration, from data already in the page.
   */
  getServerSnapshot(): SyncSnapshot;
  /** Refresh from the server. Throttled unless `force`. */
  revalidate(options?: { force?: boolean }): Promise<void>;
  /** Start fetching a full draft so opening it is instant. */
  prefetchDraft(id: string): void;
  /** Remove a draft now and delete it on the server after `delayMs`, unless undone. */
  deleteWithUndo(id: string, delayMs?: number): { undo: () => void; committed: Promise<void> };
  /** Attach focus/online listeners and load the device cache. Returns a cleanup. */
  start(): () => void;
}

const REVALIDATE_MIN_MS = 5_000;
const POLL_MS = 60_000;
const FULL_DRAFT_LIMIT = 25;
const PREFETCH_COUNT = 3;

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function toSummary({ images, carousel: _carousel, ...draft }: Draft): DraftSummary {
  return { ...draft, imageCount: images.length };
}

/** The list-level fields a DraftInput changes. */
function summaryPatch(input: DraftInput): Partial<DraftSummary> {
  const { images, carousel: _carousel, ...rest } = input;
  const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as Partial<DraftSummary>;
  return images ? { ...defined, imageCount: images.length } : defined;
}

function definedOnly<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export function createSyncEngine(
  base: DataStore,
  options: { namespace: string; initial?: InitialData; cache?: SyncCache },
): SyncEngine {
  const ns = `sync:v1:${options.namespace}`;
  const cache = options.cache;
  const listeners = new Set<() => void>();
  const initial = options.initial ?? {};
  const seeded = Boolean(initial.drafts && initial.published);

  let snap: SyncSnapshot = {
    drafts: initial.drafts,
    published: initial.published,
    settings: initial.settings,
    status: {
      online: typeof navigator === "undefined" || navigator.onLine !== false,
      saving: false,
      syncing: false,
      error: null,
      lastSyncedAt: seeded ? Date.now() : null,
    },
  };

  const serverSnap: SyncSnapshot = {
    drafts: undefined,
    published: undefined,
    settings: initial.settings,
    status: { online: true, saving: false, syncing: false, error: null, lastSyncedAt: null },
  };

  /** Full drafts, most recently used last. */
  const full = new Map<string, Draft>();
  const inflightDrafts = new Map<string, Promise<Draft>>();
  const pendingDeletes = new Map<string, { timer: ReturnType<typeof setTimeout>; commit: () => void }>();
  let writeVersion = 0;
  let inflightWrites = 0;
  let revalidating: Promise<void> | null = null;
  let lastRevalidate = seeded ? Date.now() : 0;
  let persistTimer: ReturnType<typeof setTimeout> | null = null;
  let hydrated: Promise<void> = Promise.resolve();

  // ---- state -------------------------------------------------------------

  function emit() {
    for (const listener of listeners) listener();
  }

  function set(patch: Partial<Omit<SyncSnapshot, "status">>, status?: Partial<SyncStatus>) {
    const next: SyncSnapshot = { ...snap };
    let changed = false;
    for (const key of ["drafts", "published", "settings"] as const) {
      if (!(key in patch)) continue;
      const value = patch[key];
      if (!same(snap[key], value)) {
        (next as unknown as Record<string, unknown>)[key] = value;
        changed = true;
      }
    }
    if (status) {
      const merged = { ...snap.status, ...status };
      if (!same(merged, snap.status)) {
        next.status = merged;
        changed = true;
      }
    }
    if (!changed) return;
    snap = next;
    emit();
    if ("drafts" in patch || "published" in patch || "settings" in patch) schedulePersist();
  }

  function schedulePersist() {
    if (!cache) return;
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistTimer = null;
      void cache.set(`${ns}:lists`, { drafts: snap.drafts, published: snap.published, settings: snap.settings });
    }, 300);
  }

  function setDrafts(update: (list: DraftSummary[]) => DraftSummary[]) {
    if (snap.drafts) set({ drafts: update(snap.drafts) });
  }

  function upsertSummary(draft: Draft, position: "keep" | "top" = "keep") {
    const summary = toSummary(draft);
    if (!snap.drafts) return;
    const exists = snap.drafts.some((d) => d.id === draft.id);
    if (!exists || position === "top") {
      set({ drafts: [summary, ...snap.drafts.filter((d) => d.id !== draft.id)] });
    } else {
      setDrafts((list) => list.map((d) => (d.id === draft.id ? summary : d)));
    }
  }

  function putFull(draft: Draft) {
    full.delete(draft.id);
    full.set(draft.id, draft);
    while (full.size > FULL_DRAFT_LIMIT) {
      const oldest = full.keys().next().value as string;
      full.delete(oldest);
      void cache?.del(`${ns}:draft:${oldest}`);
    }
    if (cache) {
      void cache.set(`${ns}:draft:${draft.id}`, draft);
      void cache.set(`${ns}:draft-index`, [...full.keys()]);
    }
  }

  function dropFull(id: string) {
    if (!full.delete(id)) return;
    void cache?.del(`${ns}:draft:${id}`);
    void cache?.set(`${ns}:draft-index`, [...full.keys()]);
  }

  /** A cached full draft, if it's at least as new as the list says. */
  function freshFull(id: string): Draft | undefined {
    const cached = full.get(id);
    if (!cached) return undefined;
    if (!snap.drafts) return cached;
    const summary = snap.drafts.find((d) => d.id === id);
    if (!summary) return undefined;
    return cached.updatedAt >= summary.updatedAt ? cached : undefined;
  }

  // ---- writes ------------------------------------------------------------

  async function write<T>(fn: () => Promise<T>, rollback?: () => void): Promise<T> {
    writeVersion += 1;
    inflightWrites += 1;
    set({}, { saving: true });
    try {
      return await fn();
    } catch (error) {
      rollback?.();
      throw error;
    } finally {
      inflightWrites -= 1;
      set({}, { saving: inflightWrites > 0 });
    }
  }

  /** Apply a change to one draft locally and return a function that undoes it. */
  function patchLocal(id: string, patch: Partial<DraftSummary>, fullPatch: Partial<Draft> = patch as Partial<Draft>) {
    const beforeSummary = snap.drafts?.find((d) => d.id === id);
    const beforeFull = full.get(id);
    if (beforeSummary) setDrafts((list) => list.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    if (beforeFull) full.set(id, { ...beforeFull, ...fullPatch });
    return () => {
      if (beforeSummary) setDrafts((list) => list.map((d) => (d.id === id ? beforeSummary : d)));
      if (beforeFull) full.set(id, beforeFull);
    };
  }

  function removeLocal(id: string) {
    const list = snap.drafts;
    const index = list?.findIndex((d) => d.id === id) ?? -1;
    const removed = index >= 0 ? list![index] : undefined;
    const removedFull = full.get(id);
    if (removed) setDrafts((l) => l.filter((d) => d.id !== id));
    full.delete(id);
    return () => {
      if (removed) setDrafts((l) => (l.some((d) => d.id === id) ? l : [...l.slice(0, index), removed, ...l.slice(index)]));
      if (removedFull) full.set(id, removedFull);
    };
  }

  // ---- reads -------------------------------------------------------------

  function fetchDraft(id: string): Promise<Draft> {
    const existing = inflightDrafts.get(id);
    if (existing) return existing;
    const request = base
      .getDraft(id)
      .then((draft) => {
        putFull(draft);
        // The list may be older than the draft we just read.
        const summary = snap.drafts?.find((d) => d.id === id);
        if (summary && summary.updatedAt < draft.updatedAt) upsertSummary(draft);
        return draft;
      })
      .finally(() => inflightDrafts.delete(id));
    inflightDrafts.set(id, request);
    return request;
  }

  function prefetchRecent() {
    const run = () => {
      const candidates = (snap.drafts ?? []).filter((d) => d.status !== "published").slice(0, PREFETCH_COUNT);
      for (const d of candidates) if (!freshFull(d.id)) fetchDraft(d.id).catch(() => undefined);
    };
    if (typeof window === "undefined") return;
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(run);
    else setTimeout(run, 500);
  }

  async function revalidate({ force = false }: { force?: boolean } = {}): Promise<void> {
    if (revalidating) return revalidating;
    if (!force && Date.now() - lastRevalidate < REVALIDATE_MIN_MS) return;
    lastRevalidate = Date.now();
    const version = writeVersion;
    set({}, { syncing: true });
    revalidating = Promise.all([base.listDrafts(), base.listPublished(), base.getSettings()])
      .then(([drafts, published, settings]) => {
        if (version !== writeVersion || inflightWrites > 0) {
          // A write landed while we were reading, so this copy may predate it. Try again shortly.
          lastRevalidate = 0;
          setTimeout(() => void revalidate(), 400);
          return;
        }
        const visible = drafts.filter((d) => !pendingDeletes.has(d.id));
        for (const id of [...full.keys()]) if (!drafts.some((d) => d.id === id)) dropFull(id);
        set({ drafts: visible, published, settings }, { error: null, lastSyncedAt: Date.now() });
      })
      .catch((error) => {
        set({}, { error: errorMessage(error, "Couldn't refresh. Showing your saved copy.") });
      })
      .finally(() => {
        revalidating = null;
        set({}, { syncing: false });
      });
    return revalidating;
  }

  // ---- the DataStore over the cache ----------------------------------------

  const store: DataStore = {
    mode: base.mode,

    async listDrafts() {
      if (snap.drafts) {
        void revalidate();
        return snap.drafts;
      }
      const drafts = await base.listDrafts();
      set({ drafts: drafts.filter((d) => !pendingDeletes.has(d.id)) });
      return snap.drafts ?? drafts;
    },

    async getDraft(id) {
      await hydrated;
      return freshFull(id) ?? fetchDraft(id);
    },

    createDraft(input) {
      return write(async () => {
        const draft = await base.createDraft(input);
        putFull(draft);
        upsertSummary(draft, "top");
        return draft;
      });
    },

    updateDraft(id, input) {
      const now = new Date().toISOString();
      const rollback = patchLocal(id, { ...summaryPatch(input), updatedAt: now }, { ...definedOnly(input), updatedAt: now });
      return write(async () => {
        const draft = await base.updateDraft(id, input);
        putFull(draft);
        upsertSummary(draft, "top");
        return draft;
      }, rollback);
    },

    deleteDraft(id) {
      const rollback = removeLocal(id);
      return write(async () => {
        await base.deleteDraft(id);
        dropFull(id);
      }, rollback);
    },

    duplicateDraft(id) {
      return write(async () => {
        const copy = await base.duplicateDraft(id);
        putFull(copy);
        upsertSummary(copy, "top");
        return copy;
      });
    },

    scheduleDraft(id, schedule) {
      const rollback = patchLocal(id, { status: "scheduled", scheduledAt: schedule.scheduledAt, scheduleError: null });
      return write(async () => {
        const draft = await base.scheduleDraft(id, schedule);
        putFull(draft);
        upsertSummary(draft);
        return draft;
      }, rollback);
    },

    unscheduleDraft(id) {
      const rollback = patchLocal(id, { status: "draft", scheduledAt: null, scheduleError: null });
      return write(async () => {
        const draft = await base.unscheduleDraft(id);
        putFull(draft);
        upsertSummary(draft);
        return draft;
      }, rollback);
    },

    async listPublished() {
      if (snap.published) {
        void revalidate();
        return snap.published;
      }
      const published = await base.listPublished();
      set({ published });
      return published;
    },

    addPublished(post) {
      return write(async () => {
        await base.addPublished(post);
        set({ published: [post, ...(snap.published ?? []).filter((p) => p.id !== post.id)] });
        if (post.draftId && post.status === "published") {
          patchLocal(post.draftId, { status: "published", scheduledAt: null, scheduleError: null });
        }
      });
    },

    deletePublished(id) {
      const before = snap.published;
      const post = before?.find((p) => p.id === id);
      set({ published: (before ?? []).filter((p) => p.id !== id) });
      // Its published draft goes with it (the server only removes it when it's still "published").
      const linked = post?.draftId && post.status !== "failed" ? snap.drafts?.find((d) => d.id === post.draftId && d.status === "published") : undefined;
      const restoreDraft = linked ? removeLocal(linked.id) : undefined;
      return write(
        async () => {
          const result = await base.deletePublished(id);
          if (result.draftId) dropFull(result.draftId);
          return result;
        },
        () => {
          set({ published: before });
          restoreDraft?.();
        },
      );
    },

    async getSettings() {
      if (snap.settings) return snap.settings;
      const settings = await base.getSettings();
      set({ settings });
      return settings;
    },

    saveSettings(settings) {
      const before = snap.settings;
      set({ settings });
      return write(
        async () => {
          const saved = await base.saveSettings(settings);
          set({ settings: saved });
          return saved;
        },
        () => set({ settings: before }),
      );
    },
  };

  // ---- lifecycle -----------------------------------------------------------

  async function hydrateFromCache() {
    if (!cache) return;
    if (!seeded) {
      const lists = await cache.get<InitialData>(`${ns}:lists`);
      // Only fill what the server didn't give us; never overwrite fresher data.
      if (lists) {
        set({
          ...(snap.drafts ? {} : { drafts: lists.drafts }),
          ...(snap.published ? {} : { published: lists.published }),
          ...(snap.settings ? {} : { settings: lists.settings }),
        });
      }
    }
    const index = (await cache.get<string[]>(`${ns}:draft-index`)) ?? [];
    const drafts = await Promise.all(index.map((id) => cache.get<Draft>(`${ns}:draft:${id}`)));
    for (const draft of drafts) if (draft && !full.has(draft.id)) full.set(draft.id, draft);
  }

  function flushDeletes() {
    for (const { timer, commit } of pendingDeletes.values()) {
      clearTimeout(timer);
      commit();
    }
  }

  return {
    store,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snap,
    getServerSnapshot: () => serverSnap,
    revalidate,
    prefetchDraft(id) {
      if (!freshFull(id)) fetchDraft(id).catch(() => undefined);
    },
    deleteWithUndo(id, delayMs = 5_000) {
      const restore = removeLocal(id);
      let settle!: { resolve: () => void; reject: (error: unknown) => void };
      const committed = new Promise<void>((resolve, reject) => (settle = { resolve, reject }));
      const commit = () => {
        pendingDeletes.delete(id);
        write(() => base.deleteDraft(id), restore)
          .then(() => {
            dropFull(id);
            settle.resolve();
          })
          .catch(settle.reject);
      };
      pendingDeletes.set(id, { timer: setTimeout(commit, delayMs), commit });
      return {
        committed,
        undo() {
          const pending = pendingDeletes.get(id);
          if (!pending) return;
          clearTimeout(pending.timer);
          pendingDeletes.delete(id);
          restore();
          settle.resolve();
        },
      };
    },
    start() {
      hydrated = Promise.race([hydrateFromCache().catch(() => undefined), new Promise<void>((r) => setTimeout(r, 400))]);
      void hydrated.then(() => {
        if (!seeded || !snap.drafts) void revalidate({ force: true });
        prefetchRecent();
      });

      const onVisible = () => {
        if (document.visibilityState === "visible") void revalidate();
      };
      const onOnline = () => {
        set({}, { online: true });
        void revalidate({ force: true });
      };
      const onOffline = () => set({}, { online: false });
      const timer = setInterval(() => {
        if (document.visibilityState === "visible") void revalidate();
      }, POLL_MS);

      window.addEventListener("focus", onVisible);
      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener("online", onOnline);
      window.addEventListener("offline", onOffline);
      window.addEventListener("pagehide", flushDeletes);
      return () => {
        clearInterval(timer);
        window.removeEventListener("focus", onVisible);
        document.removeEventListener("visibilitychange", onVisible);
        window.removeEventListener("online", onOnline);
        window.removeEventListener("offline", onOffline);
        window.removeEventListener("pagehide", flushDeletes);
        flushDeletes();
      };
    },
  };
}
