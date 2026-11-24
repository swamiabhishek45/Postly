"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/forms/field";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup" | "magic";

const emailSchema = z.email("Enter a valid email address");
const passwordSchema = z.string().min(8, "Use at least 8 characters");

function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>(() =>
    params.get("error") ? { form: params.get("error")! } : {},
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const emailResult = emailSchema.safeParse(email.trim());
    const passwordResult = mode === "magic" ? null : passwordSchema.safeParse(password);
    const nextErrors = {
      email: emailResult.success ? undefined : emailResult.error.issues[0]?.message,
      password: passwordResult && !passwordResult.success ? passwordResult.error.issues[0]?.message : undefined,
    };
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) return;

    setBusy(true);
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
        return;
      }
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo } });
        if (error) throw error;
        if (data.session) {
          router.replace(next);
          router.refresh();
          return;
        }
        setNotice("Check your inbox to confirm your email, then come back to sign in.");
      } else {
        const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } });
        if (error) throw error;
        setNotice("We sent you a sign-in link. Open it on this device to continue.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setErrors({
        form: /fetch|network/i.test(message) ? "Couldn't reach the authentication server. Check your connection." : message,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" className="grid grid-cols-3 rounded-lg border bg-muted/50 p-0.5">
        {(
          [
            ["signin", "Sign in"],
            ["signup", "Sign up"],
            ["magic", "Email link"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            onClick={() => {
              setMode(key);
              setErrors({});
              setNotice(null);
            }}
            className={cn(
              "h-7 rounded-md text-[13px] transition-colors",
              mode === key ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={errors.email ? true : undefined} />
        </Field>
        {mode !== "magic" ? (
          <Field label="Password" htmlFor="password" error={errors.password}>
            <Input
              id="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={errors.password ? true : undefined}
            />
          </Field>
        ) : null}

        {errors.form ? (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errors.form}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="flex items-start gap-2 rounded-lg bg-brand-soft px-3 py-2 text-sm">
            <Mail className="mt-0.5 size-4 shrink-0 text-brand" /> {notice}
          </p>
        ) : null}

        <Button type="submit" size="lg" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send sign-in link"}
        </Button>
      </form>
    </div>
  );
}
