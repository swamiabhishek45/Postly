"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { addMonths, format, isSameDay, isSameMonth, isToday, startOfDay, startOfMonth } from "date-fns";
import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Pencil,
  PenLine,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useApp } from "@/components/providers/app-provider";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { ErrorState } from "@/components/shared/empty-state";
import { ScheduleDialog } from "@/components/schedule/schedule-dialog";
import { useOAuthResult } from "@/hooks/use-oauth-result";
import { useResource } from "@/hooks/use-resource";
import { calendarEntries, dayKey, monthGrid, type CalendarEntry } from "@/lib/calendar";
import { snippet } from "@/lib/format";
import { errorMessage } from "@/lib/api/client";
import type { Draft, DraftSummary } from "@/types";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const KIND_STYLES: Record<CalendarEntry["kind"], { dot: string; chip: string; label: string }> = {
  scheduled: { dot: "bg-brand", chip: "bg-brand-soft text-brand dark:bg-brand/20 dark:text-blue-200", label: "Scheduled" },
  published: { dot: "bg-success", chip: "bg-success/10 text-success", label: "Published" },
  failed: { dot: "bg-destructive", chip: "bg-destructive/10 text-destructive", label: "Didn't publish" },
};

type ScheduleTarget = { draft: DraftSummary; day?: Date };

export function CalendarView() {
  const { store } = useApp();
  useOAuthResult();
  const drafts = useResource(() => store.listDrafts(), [store]);
  const published = useResource(() => store.listPublished(), [store]);

  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [target, setTarget] = useState<ScheduleTarget | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DraftSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const byDay = useMemo(() => calendarEntries(drafts.data ?? [], published.data ?? []), [drafts.data, published.data]);
  const days = useMemo(() => monthGrid(month), [month]);
  const loading = drafts.loading || published.loading;
  const error = drafts.error || published.error;

  const selectDay = (day: Date) => {
    setSelected(startOfDay(day));
    if (!isSameMonth(day, month)) setMonth(startOfMonth(day));
  };
  const goToday = () => selectDay(new Date());

  const upcomingCount = (drafts.data ?? []).filter((d) => d.status === "scheduled").length;

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await store.deleteDraft(pendingDelete.id);
      drafts.setData((list) => list?.filter((d) => d.id !== pendingDelete.id));
      toast.success("Scheduled post deleted");
      setPendingDelete(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const replaceDraft = (draft: Draft) => {
    const { images, ...summary } = draft;
    drafts.setData((list) => list?.map((d) => (d.id === draft.id ? { ...summary, imageCount: images.length } : d)));
  };

  return (
    <PageContainer className="max-w-7xl">
      <PageHeader
        title="Calendar"
        description={
          upcomingCount
            ? `${upcomingCount} post${upcomingCount === 1 ? "" : "s"} scheduled. They publish to LinkedIn automatically at their time.`
            : "Schedule posts to publish automatically, and see everything you've published."
        }
        actions={
          <Button asChild>
            <Link href="/create">
              <PenLine /> New post
            </Link>
          </Button>
        }
      />

      {error ? (
        <div className="mb-6">
          <ErrorState
            message={error}
            onRetry={() => {
              drafts.reload();
              published.reload();
            }}
          />
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="Month" className="min-w-0 rounded-xl border bg-card">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4">
            <h2 className="text-base font-semibold tabular-nums" aria-live="polite">
              {format(month, "MMMM yyyy")}
            </h2>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={goToday}>
                Today
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Previous month">
                <ChevronLeft />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Next month">
                <ChevronRight />
              </Button>
            </div>
          </header>

          <div className="grid grid-cols-7 border-b text-center text-[11px] font-medium text-muted-foreground" aria-hidden>
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2">
                <span className="sm:hidden">{d[0]}</span>
                <span className="hidden sm:inline">{d}</span>
              </div>
            ))}
          </div>

          <div className={cn("grid grid-cols-7", loading && "opacity-60")} role="grid" aria-busy={loading}>
            {days.map((day, i) => {
              const entries = byDay.get(dayKey(day)) ?? [];
              const inMonth = isSameMonth(day, month);
              const active = isSameDay(day, selected);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => selectDay(day)}
                  aria-pressed={active}
                  aria-label={`${format(day, "EEEE d MMMM")}${entries.length ? `, ${entries.length} post${entries.length === 1 ? "" : "s"}` : ""}`}
                  className={cn(
                    "relative flex min-h-14 min-w-0 flex-col items-stretch gap-1 border-b p-1 text-left transition-colors outline-none sm:min-h-24 sm:p-1.5 lg:min-h-28",
                    i % 7 !== 6 && "border-r",
                    i >= 35 && "border-b-0",
                    !inMonth && "bg-muted/30",
                    active ? "bg-brand-soft/60 dark:bg-brand/10" : "hover:bg-muted/50",
                    "focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center self-center rounded-full text-xs tabular-nums sm:self-start",
                      !inMonth && "text-muted-foreground/60",
                      isToday(day) && "bg-foreground font-semibold text-background",
                      active && !isToday(day) && "font-semibold text-brand",
                    )}
                  >
                    {format(day, "d")}
                  </span>

                  {/* Phones: one dot per post. */}
                  {entries.length ? (
                    <span className="flex flex-wrap justify-center gap-0.5 sm:hidden" aria-hidden>
                      {entries.slice(0, 3).map((entry) => (
                        <span key={entry.id} className={cn("size-1.5 rounded-full", KIND_STYLES[entry.kind].dot)} />
                      ))}
                    </span>
                  ) : null}

                  {/* Larger screens: time and title. */}
                  <span className="hidden min-w-0 flex-col gap-0.5 sm:flex" aria-hidden>
                    {entries.slice(0, 2).map((entry) => (
                      <span key={entry.id} className={cn("truncate rounded px-1 py-0.5 text-[11px] leading-4", KIND_STYLES[entry.kind].chip)}>
                        <span className="tabular-nums">{format(new Date(entry.at), "HH:mm")}</span> {entry.title}
                      </span>
                    ))}
                    {entries.length > 2 ? <span className="px-1 text-[11px] text-muted-foreground">+{entries.length - 2} more</span> : null}
                  </span>
                </button>
              );
            })}
          </div>

          <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t px-3 py-2.5 text-xs text-muted-foreground sm:px-4">
            {(Object.keys(KIND_STYLES) as CalendarEntry["kind"][]).map((kind) => (
              <span key={kind} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", KIND_STYLES[kind].dot)} /> {KIND_STYLES[kind].label}
              </span>
            ))}
          </footer>
        </section>

        <DayPanel
          day={selected}
          entries={byDay.get(dayKey(selected)) ?? []}
          loading={loading}
          onSchedule={setTarget}
          onDelete={setPendingDelete}
        />
      </div>

      <ScheduleDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        scheduledAt={target?.draft.status === "scheduled" ? target.draft.scheduledAt : null}
        initialDay={target?.day}
        prepare={async () => ({ draftId: target!.draft.id })}
        returnTo="/calendar"
        onChange={(draft) => {
          replaceDraft(draft);
          if (draft.scheduledAt && draft.status === "scheduled") selectDay(new Date(draft.scheduledAt));
        }}
      />

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{pendingDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              It won&apos;t be posted to LinkedIn, and the draft, its variations and photos are removed. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}

function DayPanel({
  day,
  entries,
  loading,
  onSchedule,
  onDelete,
}: {
  day: Date;
  entries: CalendarEntry[];
  loading: boolean;
  onSchedule: (target: ScheduleTarget) => void;
  onDelete: (draft: DraftSummary) => void;
}) {
  const past = day < startOfDay(new Date());

  return (
    <aside aria-label="Selected day" className="flex min-w-0 flex-col gap-4">
      <div className="rounded-xl border bg-card">
        <header className="border-b px-4 py-3">
          <h2 className="text-[15px] font-semibold">{format(day, "EEEE d MMMM")}</h2>
          <p className="text-xs text-muted-foreground">
            {isToday(day) ? "Today" : past ? "Past day" : "Upcoming"} · {entries.length ? `${entries.length} post${entries.length === 1 ? "" : "s"}` : "nothing planned"}
          </p>
        </header>

        {loading ? (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <CalendarDays className="size-5 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{past ? "No posts on this day." : "Nothing scheduled for this day yet."}</p>
          </div>
        ) : (
          <ul className="divide-y">
            {entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} onReschedule={(draft) => onSchedule({ draft })} onDelete={onDelete} />
            ))}
          </ul>
        )}
      </div>

    </aside>
  );
}

function EntryRow({
  entry,
  onReschedule,
  onDelete,
}: {
  entry: CalendarEntry;
  onReschedule: (draft: DraftSummary) => void;
  onDelete: (draft: DraftSummary) => void;
}) {
  const style = KIND_STYLES[entry.kind];
  const publishing = entry.kind === "scheduled" && entry.draft.status === "publishing";

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-center gap-2 text-xs">
        <span className="font-medium tabular-nums">{format(new Date(entry.at), "HH:mm")}</span>
        <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium", style.chip)}>
          {publishing ? (
            <Loader2 className="size-3 animate-spin" />
          ) : entry.kind === "published" ? (
            <CheckCircle2 className="size-3" />
          ) : entry.kind === "failed" ? (
            <AlertCircle className="size-3" />
          ) : (
            <CalendarClock className="size-3" />
          )}
          {publishing ? "Publishing…" : style.label}
        </span>
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{entry.title}</p>
        <p className="line-clamp-2 text-[13px] leading-5 break-words text-muted-foreground">{snippet(entry.content, 200)}</p>
      </div>
      {entry.kind === "failed" ? <p className="text-xs break-words text-destructive">{entry.error}</p> : null}

      <div className="-ml-2 flex flex-wrap gap-1">
        {entry.kind === "published" ? (
          entry.post.postUrl ? (
            <Button variant="ghost" size="sm" asChild>
              <a href={entry.post.postUrl} target="_blank" rel="noreferrer">
                View on LinkedIn <ExternalLink />
              </a>
            </Button>
          ) : null
        ) : (
          <>
            {!publishing ? (
              <Button variant="ghost" size="sm" onClick={() => onReschedule(entry.draft)}>
                <CalendarClock /> {entry.kind === "failed" ? "Reschedule" : "Change time"}
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/create?draft=${entry.draft.id}`}>
                <Pencil /> Edit
              </Link>
            </Button>
            {!publishing ? (
              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => onDelete(entry.draft)}>
                <Trash2 /> Delete
              </Button>
            ) : null}
          </>
        )}
      </div>
    </li>
  );
}
