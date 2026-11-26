"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { format } from "date-fns";
import { ArrowRight, CalendarClock, FileText, PenLine, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/components/providers/app-provider";
import { PageContainer } from "@/components/layout/page-header";
import { DraftCard } from "@/components/drafts/draft-card";
import { EmptyState, ErrorState } from "@/components/shared/empty-state";
import { TemplateIcon } from "@/components/templates/template-icon";
import { useResource } from "@/hooks/use-resource";
import { formatRelative, snippet } from "@/lib/format";
import { TEMPLATES } from "@/lib/templates";
import { VARIATION_LABELS } from "@/types";
import { SetupChecklist } from "./setup-checklist";

const QUICK_START = ["event-recap", "hackathon-experience", "community-meetup", "technical-learning"];

const noop = () => () => {};

/** Time-of-day greeting computed only in the browser (the server can't know the user's local time). */
function useGreeting() {
  return useSyncExternalStore(noop, greeting, () => "Welcome back");
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function Dashboard() {
  const { store, settings, settingsLoaded } = useApp();
  const drafts = useResource(() => store.listDrafts(), [store]);
  const firstName = settings.displayName.trim().split(/\s+/)[0];
  const hello = useGreeting();

  // Published posts aren't drafts any more.
  const unpublished = drafts.data?.filter((d) => d.status !== "published") ?? [];
  const recentDrafts = unpublished.slice(0, 4);
  const recentlyGenerated = unpublished
    .filter((d) => d.generatedVariations.length > 0 && d.generatedAt)
      .sort((a, b) => (b.generatedAt ?? "").localeCompare(a.generatedAt ?? ""))
    .slice(0, 3);
  const upcoming =
    drafts.data
      ?.filter((d) => d.status === "scheduled" && d.scheduledAt)
      .sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!))
      .slice(0, 3) ?? [];

  return (
    <PageContainer>
      <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
            {hello}
            {settingsLoaded && firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="max-w-xl text-[15px] text-muted-foreground">
            Describe what you actually experienced, and get three honest LinkedIn posts written in your voice. Edit,
            preview and publish when it feels right.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:flex">
          <Button variant="outline" size="lg" asChild>
            <Link href="/templates">Browse templates</Link>
          </Button>
          <Button size="lg" asChild>
            <Link href="/create">
              <PenLine /> Create new post
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="recent-drafts">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="recent-drafts" className="text-sm font-medium">
                Recent drafts
              </h2>
              {unpublished.length ? (
                <Link href="/drafts" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  View all <ArrowRight className="size-3" />
                </Link>
              ) : null}
            </div>
            {drafts.loading ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[0, 1].map((i) => (
                  <Skeleton key={i} className="h-40 rounded-xl" />
                ))}
              </div>
            ) : drafts.error ? (
              <ErrorState message={drafts.error} onRetry={drafts.reload} />
            ) : recentDrafts.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No drafts yet"
                description="Your drafts appear here as soon as you save or generate a post."
                action={
                  <Button size="sm" asChild>
                    <Link href="/create">Write your first post</Link>
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {recentDrafts.map((draft) => (
                  <DraftCard key={draft.id} draft={draft} />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="recent-generated">
            <h2 id="recent-generated" className="mb-3 text-sm font-medium">
              Recently generated posts
            </h2>
            {drafts.loading ? (
              <Skeleton className="h-24 rounded-xl" />
            ) : recentlyGenerated.length === 0 ? (
              <EmptyState icon={Sparkles} title="Nothing generated yet" description="Generated variations are saved automatically and show up here." />
            ) : (
              <ul className="divide-y rounded-xl border bg-card">
                {recentlyGenerated.map((draft) => {
                  const chosen = draft.generatedVariations.find((v) => v.key === draft.selectedVariation) ?? draft.generatedVariations[0];
                  return (
                    <li key={draft.id}>
                      <Link
                        href={`/create?draft=${draft.id}`}
                        className="flex flex-col gap-1 px-4 py-4 transition-colors sm:px-5 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                      >
                        <span className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                          <span className="truncate">
                            <span className="font-medium text-foreground">{draft.title}</span>
                            {chosen ? ` · ${VARIATION_LABELS[chosen.key]}` : ""}
                          </span>
                          <span className="shrink-0">{formatRelative(draft.generatedAt!)}</span>
                        </span>
                        <span className="line-clamp-2 text-[13px] leading-5 break-words text-foreground/80">{snippet(chosen?.content ?? "", 240)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {upcoming.length ? (
            <section aria-labelledby="upcoming">
              <div className="mb-3 flex items-center justify-between">
                <h2 id="upcoming" className="text-sm font-medium">
                  Upcoming
                </h2>
                <Link href="/calendar" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  Calendar <ArrowRight className="size-3" />
                </Link>
              </div>
              <ul className="divide-y rounded-xl border bg-card">
                {upcoming.map((draft) => (
                  <li key={draft.id}>
                    <Link
                      href={`/create?draft=${draft.id}`}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                    >
                      <span className="flex size-9 shrink-0 flex-col items-center justify-center rounded-md bg-brand-soft text-brand dark:bg-brand/20 dark:text-blue-200">
                        <span className="text-[10px] leading-none font-medium uppercase">{format(new Date(draft.scheduledAt!), "MMM")}</span>
                        <span className="text-sm leading-tight font-semibold">{format(new Date(draft.scheduledAt!), "d")}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{draft.title}</span>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <CalendarClock className="size-3" /> {format(new Date(draft.scheduledAt!), "EEE, HH:mm")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <SetupChecklist />
          <section aria-labelledby="quick-start">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="quick-start" className="text-sm font-medium">
                Quick start
              </h2>
              <Link href="/templates" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                All templates <ArrowRight className="size-3" />
              </Link>
            </div>
            <ul className="flex flex-col gap-1.5">
              {QUICK_START.map((slug) => {
                const template = TEMPLATES.find((t) => t.slug === slug)!;
                return (
                  <li key={slug}>
                    <Link
                      href={`/create?template=${slug}`}
                      className="group flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5 transition-colors hover:border-foreground/20 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
                        <TemplateIcon icon={template.icon} className="size-4 text-foreground/70" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{template.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{template.description}</span>
                      </span>
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </PageContainer>
  );
}
