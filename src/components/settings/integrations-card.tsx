"use client";

import { CheckCircle2, CircleDashed } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";

export function IntegrationsCard() {
  const { config } = useApp();

  const rows = [
    {
      name: "OpenAI",
      ok: config.ai.configured,
      detail: config.ai.configured ? `Model: ${config.ai.model}` : "Set OPENAI_API_KEY (and optionally OPENAI_MODEL).",
    },
    {
      name: "Supabase",
      ok: config.storage === "supabase",
      detail:
        config.storage === "supabase"
          ? "Cloud drafts enabled, secured by your Clerk sign-in."
          : "Local mode. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, then run the migrations.",
    },
    {
      name: "LinkedIn",
      ok: config.linkedin.configured,
      detail: config.linkedin.configured ? "Publishing enabled through your Clerk LinkedIn connection." : `Missing: ${config.linkedin.missing.join(", ")}`,
    },
  ];

  return (
    <section id="integrations" className="scroll-mt-24 rounded-xl border bg-card">
      <header className="border-b px-5 py-4 sm:px-6">
        <h2 className="text-[15px] font-semibold">Integrations</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Server configuration status. Secrets are never sent to your browser.</p>
      </header>
      <ul className="divide-y">
        {rows.map((row) => (
          <li key={row.name} className="flex items-start gap-3 px-5 py-3.5 sm:px-6">
            {row.ok ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Configured" />
            ) : (
              <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Not configured" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium">{row.name}</p>
              <p className="text-xs break-words text-muted-foreground">{row.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
