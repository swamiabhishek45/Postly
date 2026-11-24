"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  applyTheme,
  readPreference,
  resolveTheme,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystem = () => {
    // Following the OS: re-apply when it switches.
    if (readPreference() === "system") applyTheme(resolveTheme("system"));
    onChange();
  };
  const onStorage = (event: StorageEvent) => {
    // Another tab changed the theme.
    if (event.key !== THEME_STORAGE_KEY) return;
    applyTheme(resolveTheme(readPreference()));
    onChange();
  };
  media.addEventListener("change", onSystem);
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    media.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

const getResolved = (): ResolvedTheme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

export function useTheme() {
  const preference = useSyncExternalStore<ThemePreference>(subscribe, readPreference, () => "system");
  const resolved = useSyncExternalStore<ResolvedTheme>(subscribe, getResolved, () => "light");

  const setTheme = useCallback((next: ThemePreference) => {
    try {
      if (next === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
      else window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage unavailable (private mode): still apply for this page view.
    }
    applyTheme(resolveTheme(next));
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  return { preference, resolved, setTheme };
}
