"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api/client";
import { DEFAULT_SETTINGS } from "@/lib/data/defaults";
import { createLocalStore, createRemoteStore, type DataStore } from "@/lib/store";
import type { AppConfig, LinkedInStatus, UserSettings } from "@/types";

interface AppContextValue {
  config: AppConfig;
  store: DataStore;
  settings: UserSettings;
  settingsLoaded: boolean;
  setSettings: (settings: UserSettings) => void;
  linkedin: LinkedInStatus | null;
  refreshLinkedIn: () => Promise<LinkedInStatus>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ config, children }: { config: AppConfig; children: React.ReactNode }) {
  const store = useMemo(() => (config.storage === "supabase" ? createRemoteStore() : createLocalStore()), [config.storage]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [linkedin, setLinkedIn] = useState<LinkedInStatus | null>(null);

  useEffect(() => {
    let active = true;
    store
      .getSettings()
      .then((value) => active && setSettings(value))
      .catch(() => undefined)
      .finally(() => active && setSettingsLoaded(true));
    return () => {
      active = false;
    };
  }, [store]);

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

  const value = useMemo(
    () => ({ config, store, settings, settingsLoaded, setSettings, linkedin, refreshLinkedIn }),
    [config, store, settings, settingsLoaded, linkedin, refreshLinkedIn],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside <AppProvider>");
  return value;
}
