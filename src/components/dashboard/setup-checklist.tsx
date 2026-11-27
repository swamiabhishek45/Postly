"use client";

import { CheckCircle2, Circle } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useOpenAccount } from "@/components/account/account";

/** Shows which integrations still need configuration. Hidden once everything is set up. */
export function SetupChecklist() {
  const { config, linkedin } = useApp();
  const openAccount = useOpenAccount();

  const items = [
    {
      done: config.ai.configured,
      title: "AI generation",
      detail: config.ai.configured ? `Using ${config.ai.model}` : "Add OPENAI_API_KEY to generate posts",
    },
    {
      done: config.storage === "supabase",
      title: "Cloud storage",
      detail: config.storage === "supabase" ? "Supabase connected" : "Local mode: drafts stay in this browser. Add Supabase keys to sync.",
    },
    {
      done: Boolean(linkedin?.connected),
      title: "LinkedIn publishing",
      detail: !config.linkedin.configured
        ? "Not configured: publishing runs as a labelled simulation"
        : linkedin?.connected
          ? `Connected as ${linkedin.profile?.name}`
          : linkedin?.needsReconnect ? "Reconnect LinkedIn under Manage account to allow posting." : "Connect LinkedIn under Manage account.",
    },
  ];

  if (items.every((i) => i.done)) return null;

  return (
    <section aria-labelledby="setup-title" className="rounded-[24px] border bg-card">
      <div className="flex items-center justify-between border-b px-4 py-3 sm:px-5">
        <h2 id="setup-title" className="text-sm font-medium">
          Finish setting up
        </h2>
        <button type="button" onClick={() => openAccount()} className="text-xs text-muted-foreground hover:text-foreground">
          Manage account
        </button>
      </div>
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.title} className="flex items-start gap-3 px-4 py-3 sm:px-5">
            {item.done ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Done" />
            ) : (
              <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-label="Not done" />
            )}
            <div className="min-w-0">
              <p className="text-sm">{item.title}</p>
              <p className="text-xs text-muted-foreground">{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
