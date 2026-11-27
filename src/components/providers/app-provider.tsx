"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { apiFetch } from "@/lib/api/client";
import { DEFAULT_SETTINGS } from "@/lib/data/defaults";
import { createLocalStore, createRemoteStore, type DataStore } from "@/lib/store";
import { createSyncEngine, type InitialData, type SyncEngine } from "@/lib/sync/engine";
import { idb } from "@/lib/sync/idb";
import type { AppConfig, LinkedInStatus, UserSettings } from "@/types";

interface AppContextValue {
  config: AppConfig;
  /** The cache-aware store: every write through it updates every page. */
  store: DataStore;
  sync: SyncEngine;
  settings: UserSettings;
  settingsLoaded: boolean;
  /** Kept for callers that save settings themselves; the store already updates the cache. */
  setSettings: (settings: UserSettings) => void;
  linkedin: LinkedInStatus | null;
  refreshLinkedIn: () => Promise<LinkedInStatus>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  config,
  initial,
  children,
}: {
  config: AppConfig;
  /** Data the server already read for this request, so the first paint has it. */
  initial?: InitialData;
  children: React.ReactNode;
}) {
  const [sync] = useState(() => {
    const base = config.storage === "supabase" ? createRemoteStore() : createLocalStore();
    return createSyncEngine(base, {
      namespace: `${config.storage}:${config.user?.id ?? "anon"}`,
      initial,
      cache: config.storage === "supabase" ? idb : undefined,
    });
  });
  const snapshot = useSyncExternalStore(sync.subscribe, sync.getSnapshot, sync.getServerSnapshot);
  const [linkedin, setLinkedIn] = useState<LinkedInStatus | null>(null);

  useEffect(() => sync.start(), [sync]);

  const fetchLinkedIn = useCallback(
    (): Promise<LinkedInStatus> =>
      apiFetch<LinkedInStatus>("/api/linkedin/status", { cache: "no-store" }).catch(() => ({
        configured: config.linkedin.configured,
        missing: config.linkedin.missing,
        connected: false,
        needsReconnect: false,
        profile: null,
      })),
    [config.linkedin],
  );

  const refreshLinkedIn = useCallback(async () => {
    const status = await fetchLinkedIn();
    setLinkedIn(status);
    return status;
  }, [fetchLinkedIn]);

  useEffect(() => {
    let active = true;
    fetchLinkedIn().then((status) => active && setLinkedIn(status));
    return () => {
      active = false;
    };
  }, [fetchLinkedIn]);

  const settings = snapshot.settings ?? DEFAULT_SETTINGS;
  const settingsLoaded = snapshot.settings !== undefined;
  const setSettings = useCallback(() => undefined, []);

  const value = useMemo(
    () => ({ config, store: sync.store, sync, settings, settingsLoaded, setSettings, linkedin, refreshLinkedIn }),
    [config, sync, settings, settingsLoaded, setSettings, linkedin, refreshLinkedIn],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside <AppProvider>");
  return value;
}

function useSnapshot() {
  const { sync } = useApp();
  return useSyncExternalStore(sync.subscribe, sync.getSnapshot, sync.getServerSnapshot);
}

const EMPTY: never[] = [];

/** Every draft summary, newest first. `ready` is false only until the first copy arrives. */
export function useDrafts() {
  const { drafts } = useSnapshot();
  return { drafts: drafts ?? EMPTY, ready: drafts !== undefined };
}

export function usePublished() {
  const { published } = useSnapshot();
  return { published: published ?? EMPTY, ready: published !== undefined };
}

export function useSyncStatus() {
  return useSnapshot().status;
}
