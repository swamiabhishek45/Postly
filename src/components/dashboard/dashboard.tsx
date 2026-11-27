"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { format } from "date-fns";
import { ArrowRight, Check, Flame, Lightbulb, PenLine, Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp, useDrafts, usePublished } from "@/components/providers/app-provider";
import { PageContainer } from "@/components/layout/page-header";
import { AppTitle, TitleTile } from "@/components/layout/app-title";
import { CaptureBox } from "@/components/capture/quick-capture";
import { DraftCard } from "@/components/drafts/draft-card";
import { Panel } from "@/components/shared/panel";
import { TemplateIcon } from "@/components/templates/template-icon";
import { draftStage, goingCold, weekStreak, weekStrip } from "@/lib/drafts/insights";
import { snippet } from "@/lib/format";
import { TEMPLATES } from "@/lib/templates";
import { SetupChecklist } from "./setup-checklist";

const QUICK_START = ["event-recap", "hackathon-experience", "community-meetup", "technical-learning"];
const TEMPLATE_COLORS = ["#378fe9", "#df704d", "#6dae4f", "#8b7cf6"];

const noop = () => () => {};

/** Time-of-day greeting computed only in the browser (the server can't know the user's local time). */
function useGreeting() {
  return useSyncExternalStore(noop, greeting, () => "Hello");
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Up late";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** "Now" in the browser (null while hydrating: the server doesn't know the viewer's timezone). */
function useNow(): Date | null {
  return useSyncExternalStore(noop, nowSnapshot, () => null);
}
let cachedNow: Date | null = null;
function nowSnapshot() {
  if (!cachedNow || Date.now() - cachedNow.getTime() > 60_000) cachedNow = new Date();
  return cachedNow;
}

export function Dashboard() {
  const { settings, settingsLoaded, sync } = useApp();
  const { drafts, ready } = useDrafts();
  const hello = useGreeting();
  const now = useNow();
  const firstName = settings.displayName.trim().split(/\s+/)[0];

  const unpublished = useMemo(() => drafts.filter((d) => d.status !== "published"), [drafts]);
  const cold = useMemo(() => (now ? goingCold(unpublished, now).slice(0, 3) : []), [unpublished, now]);
  const coldIds = new Set(cold.map((c) => c.draft.id));
  const recent = unpublished.filter((d) => !coldIds.has(d.id) && draftStage(d) !== "scheduled").slice(0, 4);
  const upcoming = unpublished
    .filter((d) => draftStage(d) === "scheduled" && d.scheduledAt)
    .sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!))
    .slice(0, 3);

  return (
    <PageContainer>
      <AppTitle
        lead={
          <>
            {hello}
            {settingsLoaded && firstName ? `, ${firstName}` : ""}.
          </>
        }
        rest={
          <>
            What happened <TitleTile icon={Lightbulb} color="#f5bb5c" dark tilt={-8} /> this week?
          </>
        }
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-8">
          <CaptureBox className="app-enter" />

          {cold.length ? (
            <section aria-labelledby="cold" className="app-enter" style={{ "--delay": "60ms" } as React.CSSProperties}>
              <div className="mb-3 flex items-end justify-between gap-3 px-1">
                <div>
                  <h2 id="cold" className="flex items-center gap-1.5 text-sm font-medium">
                    <Snowflake className="size-3.5 text-[#378fe9]" aria-hidden /> Going cold
                  </h2>
                  <p className="text-xs text-muted-foreground">People remember a moment for about a week. Post these soon.</p>
                </div>
              </div>
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {cold.map(({ draft, days }, i) => (
                  <li key={draft.id}>
                    <Link
                      href={`/create?draft=${draft.id}`}
                      onPointerEnter={() => sync.prefetchDraft(draft.id)}
                      className="group flex h-full flex-col gap-2 rounded-[18px] bg-[#378fe9]/[0.06] p-3.5 ring-1 ring-[#378fe9]/15 transition-[translate,background-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:bg-[#378fe9]/10 dark:bg-[#378fe9]/10"
                      style={{ rotate: `${[-0.6, 0.4, -0.3][i]}deg` }}
                    >
                      <span className="text-[11px] font-medium text-[#2b74c2] tabular-nums dark:text-[#8cc1f5]">
                        {days} days ago · {draftStage(draft) === "idea" ? "not written yet" : "written, not posted"}
                      </span>
                      <span className="line-clamp-2 text-sm font-semibold tracking-[-0.01em]">{draft.title}</span>
                      <span className="mt-auto flex items-center gap-1 text-xs text-muted-foreground transition-colors group-hover:text-foreground">
                        {draftStage(draft) === "idea" ? "Write it" : "Finish it"} <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <Panel
            title="Pick up where you left off"
            action={unpublished.length > recent.length ? { href: "/drafts", label: "All drafts" } : undefined}
            className="app-enter"
            bodyClassName="bg-transparent shadow-none ring-0 dark:ring-0"
            style={{ "--delay": "120ms" } as React.CSSProperties}
          >
            {!ready ? (
              <div className="h-44" />
            ) : recent.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-[18px] bg-card px-6 py-10 text-center ring-1 ring-black/5 dark:ring-white/5">
                <p className="max-w-xs text-sm text-muted-foreground">
                  {unpublished.length ? "Everything else is scheduled. Nice." : "Nothing here yet. Jot down one moment above and it lands here."}
                </p>
                <Link href="/create" className="flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
                  <PenLine className="size-3.5" /> Or start a full post
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {recent.map((draft) => (
                  <DraftCard key={draft.id} draft={draft} />
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {now ? <WeekPanel now={now} /> : <div className="h-72" aria-hidden />}

          {upcoming.length ? (
            <Panel title="Up next" action={{ href: "/calendar", label: "Calendar" }} className="app-enter" style={{ "--delay": "80ms" } as React.CSSProperties}>
              <ul className="divide-y">
                {upcoming.map((draft) => (
                  <li key={draft.id}>
                    <Link
                      href={`/create?draft=${draft.id}`}
                      onPointerEnter={() => sync.prefetchDraft(draft.id)}
                      className="flex items-center gap-3 px-3.5 py-3 transition-colors first:rounded-t-[18px] last:rounded-b-[18px] hover:bg-muted/50"
                    >
                      <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-[12px] bg-[#378fe9] text-white shadow-sm" style={{ rotate: "-4deg" }}>
                        <span className="text-[9px] leading-none font-semibold uppercase">{format(new Date(draft.scheduledAt!), "MMM")}</span>
                        <span className="text-sm leading-tight font-bold">{format(new Date(draft.scheduledAt!), "d")}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{draft.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {format(new Date(draft.scheduledAt!), "EEE, HH:mm")} · {snippet(draft.finalContent, 40)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <SetupChecklist />

          <Panel title="Start from a template" action={{ href: "/templates", label: "All" }} className="app-enter" style={{ "--delay": "140ms" } as React.CSSProperties}>
            <ul className="divide-y">
              {QUICK_START.map((slug, i) => {
                const template = TEMPLATES.find((t) => t.slug === slug)!;
                return (
                  <li key={slug}>
                    <Link
                      href={`/create?template=${slug}`}
                      className="group flex items-center gap-3 px-3.5 py-2.5 transition-colors first:rounded-t-[18px] last:rounded-b-[18px] hover:bg-muted/50"
                    >
                      <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-[10px] text-white shadow-sm transition-transform duration-300 ease-[var(--ease-pop)] group-hover:scale-110"
                        style={{ background: TEMPLATE_COLORS[i], rotate: `${i % 2 ? 5 : -5}deg` }}
                      >
                        <TemplateIcon icon={template.icon} className="size-4" />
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
          </Panel>
        </div>
      </div>
    </PageContainer>
  );
}

/** This week at a glance: a dot per day, progress toward the weekly goal, and the streak. */
function WeekPanel({ now }: { now: Date }) {
  const { settings } = useApp();
  const { drafts } = useDrafts();
  const { published } = usePublished();
  const days = useMemo(() => weekStrip(drafts, published, now), [drafts, published, now]);
  const streak = useMemo(() => weekStreak(published, now), [published, now]);
  const goal = settings.defaults.weeklyGoal || 2;
  const posted = days.reduce((n, d) => n + d.published, 0);
  const planned = days.reduce((n, d) => n + (d.isPast ? 0 : d.scheduled), 0);
  const met = posted >= goal;

  return (
    <Panel title="This week" action={{ href: "/settings#goal", label: `Goal: ${goal}` }} className="app-enter">
      <div className="p-4">
        <p className="text-[15px] font-semibold tracking-[-0.01em]">
          {met ? (
            <>Goal reached. {posted} posted.</>
          ) : (
            <>
              {posted} of {goal} posted
              {planned ? <span className="font-normal text-muted-foreground"> · {planned} on the way</span> : null}
            </>
          )}
        </p>
        <div className="mt-2.5 flex gap-1" aria-hidden>
          {Array.from({ length: goal }, (_, i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors duration-500",
                i < posted ? "bg-[#6dae4f]" : i < posted + planned ? "bg-[#378fe9]/50" : "bg-muted",
              )}
            />
          ))}
        </div>

        <ol className="mt-4 grid grid-cols-7 gap-1" aria-label="Days this week">
          {days.map((day) => {
            const label = `${format(day.date, "EEEE")}: ${day.published ? `${day.published} posted` : day.scheduled ? `${day.scheduled} scheduled` : "nothing"}`;
            return (
              <li key={day.key} className="flex flex-col items-center gap-1.5" aria-label={label}>
                <span className={cn("text-[10px] font-medium text-muted-foreground", day.isToday && "text-foreground")}>{format(day.date, "EEEEE")}</span>
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-[10px] text-xs tabular-nums transition-transform",
                    day.published
                      ? "bg-[#6dae4f] text-white shadow-sm"
                      : day.scheduled
                        ? "bg-[#378fe9]/10 text-[#2b74c2] ring-1 ring-[#378fe9]/40 ring-inset dark:text-[#8cc1f5]"
                        : "bg-muted/70 text-muted-foreground",
                    day.isToday && !day.published && "ring-2 ring-foreground/70 ring-inset",
                  )}
                  style={day.published ? { rotate: day.date.getDay() % 2 ? "5deg" : "-5deg" } : undefined}
                >
                  {day.published ? <Check className="size-4" strokeWidth={3} /> : format(day.date, "d")}
                </span>
              </li>
            );
          })}
        </ol>

        <p className="mt-4 flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
          <Flame className={cn("size-4", streak ? "text-[#df704d]" : "text-muted-foreground/50")} aria-hidden />
          {streak ? (
            <span>
              <span className="font-semibold text-foreground">{streak}-week streak.</span> {posted ? "Keep it going." : "Post this week to keep it."}
            </span>
          ) : (
            <span>Post once this week to start a streak.</span>
          )}
        </p>
      </div>
    </Panel>
  );
}
