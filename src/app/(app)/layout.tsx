import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/layout/app-shell";
import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";
import { AppProvider } from "@/components/providers/app-provider";
import { getAppConfig } from "@/lib/app-config";

/**
 * Reads server configuration and the session at request time, never at build time.
 * Signed-out visitors are sent to /sign-in. Route handlers check the session themselves.
 */
async function ConfiguredApp({ children }: { children: React.ReactNode }) {
  await connection();
  await auth.protect();
  const config = await getAppConfig();
  return (
    <AppProvider config={config}>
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
