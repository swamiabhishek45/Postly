import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/layout/logo";
import { isSupabaseConfigured } from "@/lib/config";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

async function LoginCard() {
  await connection();
  const enabled = isSupabaseConfigured();
  return enabled ? (
    <Suspense>
      <LoginForm />
    </Suspense>
  ) : (
    <div className="flex flex-col gap-4 text-sm">
      <p>
        Accounts aren&apos;t enabled because Supabase isn&apos;t configured. The app runs in local mode and saves your work in this
        browser.
      </p>
      <Button asChild>
        <Link href="/dashboard">Continue in local mode</Link>
      </Button>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <LogoMark className="size-9 rounded-lg [&_svg]:size-5" />
          <div>
            <h1 className="text-xl font-semibold">Content Studio</h1>
            <p className="mt-1 text-sm text-muted-foreground">Write LinkedIn posts that sound like you.</p>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <Suspense fallback={<div className="h-48" />}>
            <LoginCard />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
