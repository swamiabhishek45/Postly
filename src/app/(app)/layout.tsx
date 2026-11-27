import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/layout/app-shell";
import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";
import { AppProvider } from "@/components/providers/app-provider";
import { getAppConfig } from "@/lib/app-config";
import { isSupabaseConfigured } from "@/lib/config";
import { getSettings, listDrafts, listPublished } from "@/lib/data/supabase-repo";
import { createClient } from "@/lib/supabase/server";
import type { InitialData } from "@/lib/sync/engine";

/**
 * The user's drafts, history and settings, read while the page renders so the app
 * opens with them already in place. Any failure just leaves the client to fetch.
 */
async function loadInitialData(userId: string): Promise<InitialData | undefined> {
  if (!isSupabaseConfigured()) return undefined;
  try {
    const supabase = createClient();
    const [drafts, published, settings] = await Promise.all([
      listDrafts(supabase, userId),
      listPublished(supabase, userId),
      getSettings(supabase, userId),
    ]);
    return { drafts, published, settings };
  } catch (error) {
    console.error("[app] couldn't preload data", error);
    return undefined;
  }
}

/**
 * Reads server configuration and the session at request time, never at build time.
 * Signed-out visitors are sent to /sign-in. Route handlers check the session themselves.
 * Client navigations keep this layout, so it runs once per full page load.
 */
async function ConfiguredApp({ children }: { children: React.ReactNode }) {
  await connection();
  const { userId } = await auth.protect();
  const [config, initial] = await Promise.all([getAppConfig(), loadInitialData(userId)]);
  return (
    <AppProvider config={config} initial={initial}>
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <ConfiguredApp>{children}</ConfiguredApp>
    </Suspense>
  );
}
