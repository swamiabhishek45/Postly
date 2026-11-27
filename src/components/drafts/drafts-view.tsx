"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { motion } from "motion/react";
import { CalendarClock, Copy, FileText, ImageIcon, PenLine, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApp, useDrafts } from "@/components/providers/app-provider";
import { PageContainer } from "@/components/layout/page-header";
import { AppTitle, TitleTile } from "@/components/layout/app-title";
import { Keys } from "@/components/layout/command-menu";
import { ScheduleDialog } from "@/components/schedule/schedule-dialog";
import { Panel, StagePill } from "@/components/shared/panel";
import { errorMessage } from "@/lib/api/client";
import { coldDays, draftStage, STAGE_META, STAGE_ORDER, type DraftStage } from "@/lib/drafts/insights";
import { formatRelative, snippet } from "@/lib/format";
import { EVENT_TYPE_LABELS } from "@/lib/validations/post-form";
import type { DraftSummary } from "@/types";
import { stageLabel } from "./draft-card";

type Filter = "all" | Exclude<DraftStage, "published">;

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.closest("[role=dialog]") !== null);
}

/** Touch screens get swipe actions; a mouse gets hover buttons instead. */
function useCoarsePointer() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarse(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return coarse;
}

export function DraftsView() {
  const { store, sync } = useApp();
  const { drafts, ready } = useDrafts();
  const router = useRouter();
  const coarse = useCoarsePointer();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState<DraftSummary | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Published posts leave the drafts list; they live on the Published page.
  const unpublished = useMemo(() => drafts.filter((d) => d.status !== "published"), [drafts]);
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: unpublished.length, attention: 0, idea: 0, written: 0, scheduled: 0 };
    for (const d of unpublished) c[draftStage(d) as Exclude<DraftStage, "published">] += 1;
    return c;
  }, [unpublished]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = unpublished.filter((d) => {
      if (filter !== "all" && draftStage(d) !== filter) return false;
      if (!q) return true;
      return [d.title, d.eventName, d.finalContent, d.formData.experience.whatHappened].some((v) => v.toLowerCase().includes(q));
    });
    return STAGE_ORDER.map((stage) => ({
      stage,
      items: matches
        .filter((d) => draftStage(d) === stage)
        .sort((a, b) => (stage === "scheduled" ? (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? "") : 0)),
    })).filter((g) => g.items.length > 0);
  }, [unpublished, query, filter]);

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const selected = flat.find((d) => d.id === selectedId) ?? null;

  useEffect(() => {
    if (selected) sync.prefetchDraft(selected.id);
  }, [selected, sync]);

  const remove = useCallback(
    (draft: DraftSummary) => {
      const index = flat.findIndex((d) => d.id === draft.id);
      const next = flat[index + 1] ?? flat[index - 1];
      setSelectedId(next?.id ?? null);
      const { undo, committed } = sync.deleteWithUndo(draft.id);
      toast(`Deleted “${draft.title}”`, {
        action: {
          label: "Undo",
          onClick: () => {
            undo();
            setSelectedId(draft.id);
          },
        },
        duration: 5000,
      });
      committed.catch((error) => toast.error(errorMessage(error, "Couldn't delete that draft. It's back in your list.")));
    },
    [flat, sync],
  );

  const duplicate = useCallback(
    async (draft: DraftSummary) => {
      try {
        const copy = await store.duplicateDraft(draft.id);
        setSelectedId(copy.id);
        toast.success("Duplicated", { action: { label: "Open", onClick: () => router.push(`/create?draft=${copy.id}`) } });
      } catch (error) {
        toast.error(errorMessage(error));
      }
    },
    [store, router],
  );

  const schedule = useCallback((draft: DraftSummary) => {
    if (draftStage(draft) === "idea") {
      toast("Write it first", { description: "An idea needs post text before it can be scheduled." });
      return;
    }
    setScheduling(draft);
  }, []);

  // j/k to move, Enter to open, s/d/⌫ to act. Off while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const index = flat.findIndex((d) => d.id === selectedId);
      const move = (delta: number) => {
        e.preventDefault();
        const next = flat[Math.max(0, Math.min(flat.length - 1, index === -1 ? 0 : index + delta))];
        if (next) {
          setSelectedId(next.id);
          document.getElementById(`draft-row-${next.id}`)?.scrollIntoView({ block: "nearest" });
        }
      };
      if (e.key === "j" || e.key === "ArrowDown") move(1);
      else if (e.key === "k" || e.key === "ArrowUp") move(-1);
      else if (e.key === "f") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape") setSelectedId(null);
      else if (!selected) return;
      else if (e.key === "Enter" || e.key === "e") {
        e.preventDefault();
        router.push(`/create?draft=${selected.id}`);
      } else if (e.key === "s") {
        e.preventDefault();
        schedule(selected);
      } else if (e.key === "d") {
        e.preventDefault();
        void duplicate(selected);
      } else if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        remove(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flat, selectedId, selected, router, schedule, duplicate, remove]);

  const waiting = counts.idea + counts.written;

  return (
    <PageContainer className="max-w-7xl">
      <AppTitle
        lead={
          ready ? (
            <>
              {waiting || "No"} draft{waiting === 1 ? "" : "s"} <TitleTile icon={FileText} color="#f5bb5c" dark />
            </>
          ) : (
            <>Your drafts</>
          )
        }
        rest={
          counts.attention ? (
            <>
              and <span className="text-[#df704d]">{counts.attention} needing you.</span>
            </>
          ) : (
            "waiting for their moment."
          )
        }
        actions={
          <Button size="lg" className="rounded-full" asChild>
            <Link href="/create">
              <PenLine /> New post
            </Link>
          </Button>
        }
      />

      <div className="app-enter mb-5 flex flex-col gap-3 md:flex-row md:items-center" style={{ "--delay": "40ms" } as React.CSSProperties}>
        <div className="relative md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (e.currentTarget.blur(), setQuery(""))}
            placeholder="Search drafts"
            className="h-10 rounded-full pl-9"
            aria-label="Search drafts"
          />
          <Keys keys="f" className="absolute top-1/2 right-3 -translate-y-1/2 max-md:hidden" />
        </div>
        <div role="radiogroup" aria-label="Filter by stage" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 md:pb-0">
          {(["all", ...STAGE_ORDER] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-colors",
                filter === f ? "bg-foreground text-background" : "bg-muted/70 text-foreground/75 hover:bg-muted",
              )}
            >
              {f !== "all" ? <span className="size-1.5 rounded-full" style={{ background: STAGE_META[f].color }} aria-hidden /> : null}
              {f === "all" ? "All" : STAGE_META[f].label}
              <span className={cn("tabular-nums", filter === f ? "text-background/60" : "text-muted-foreground")}>{counts[f]}</span>
            </button>
          ))}
        </div>
      </div>

      {!ready ? null : unpublished.length === 0 ? (
        <EmptyDrafts />
      ) : flat.length === 0 ? (
        <p className="rounded-[24px] bg-muted/50 px-6 py-14 text-center text-sm text-muted-foreground">Nothing matches. Try another word or filter.</p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-5">
            {groups.map((group, gi) => (
              <Panel
                key={group.stage}
                className="app-enter"
                style={{ "--delay": `${80 + gi * 40}ms` } as React.CSSProperties}
                title={
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{ background: STAGE_META[group.stage].color }} aria-hidden />
                    {STAGE_META[group.stage].label}
                    <span className="font-normal text-muted-foreground tabular-nums">{group.items.length}</span>
                    <span className="font-normal text-muted-foreground max-sm:hidden">· {STAGE_META[group.stage].hint}</span>
                  </span>
                }
              >
                <ul className="divide-y overflow-hidden rounded-[18px]">
                  {group.items.map((draft) => (
                    <DraftRow
                      key={draft.id}
                      draft={draft}
                      selected={draft.id === selectedId}
                      swipe={coarse}
                      onSelect={() => setSelectedId(draft.id)}
                      onSchedule={() => schedule(draft)}
                      onDuplicate={() => void duplicate(draft)}
                      onDelete={() => remove(draft)}
                    />
                  ))}
                </ul>
              </Panel>
            ))}
            <p className="hidden items-center gap-3 px-2 text-xs text-muted-foreground lg:flex">
              <Keys keys="j k" /> move <Keys keys="↵" /> open <Keys keys="s" /> schedule <Keys keys="d" /> duplicate <Keys keys="⌫" /> delete
            </p>
          </div>

          <aside className="sticky top-6 hidden lg:block" aria-label="Preview">
            {selected ? (
              <Peek draft={selected} onSchedule={() => schedule(selected)} onDuplicate={() => void duplicate(selected)} onDelete={() => remove(selected)} />
            ) : (
              <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-[24px] border border-dashed text-center text-sm text-muted-foreground">
                <p>Select a draft to preview it here.</p>
                <p className="flex items-center gap-1.5 text-xs">
                  or press <Keys keys="j" />
                </p>
              </div>
            )}
          </aside>
        </div>
      )}

      <ScheduleDialog
        open={scheduling !== null}
        onOpenChange={(open) => !open && setScheduling(null)}
        scheduledAt={scheduling?.status === "scheduled" ? scheduling.scheduledAt : null}
        prepare={async () => ({ draftId: scheduling!.id })}
        returnTo="/drafts"
        onChange={() => undefined}
      />
    </PageContainer>
  );
}

function rowMeta(draft: DraftSummary) {
  const days = coldDays(draft);
  if (draftStage(draft) === "scheduled" && draft.scheduledAt) return format(new Date(draft.scheduledAt), "EEE d MMM, HH:mm");
  if (days) return `${days}d old`;
  return formatRelative(draft.updatedAt);
}

function DraftRow({
  draft,
  selected,
  swipe,
  onSelect,
  onSchedule,
  onDuplicate,
  onDelete,
}: {
  draft: DraftSummary;
  selected: boolean;
  swipe: boolean;
  onSelect: () => void;
  onSchedule: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { sync } = useApp();
  const [dx, setDx] = useState(0);
  const dragged = useRef(false);
  const text = draft.finalContent || draft.formData.experience.whatHappened;
  const stage = draftStage(draft);
  const href = `/create?draft=${draft.id}`;

  const body = (
    <div
      className={cn(
        "group relative flex items-center gap-3 bg-card px-4 py-3 transition-colors",
        selected ? "bg-accent" : "hover:bg-muted/40",
        stage === "attention" && "bg-[#df704d]/[0.04]",
      )}
    >
      <span className="size-2 shrink-0 rounded-full" style={{ background: STAGE_META[stage].color }} aria-hidden />
      <div className="min-w-0 flex-1">
        <Link
          href={href}
          onPointerEnter={() => {
            sync.prefetchDraft(draft.id);
            // A mouse previews whatever it rests on, like Linear's peek.
            if (!swipe) onSelect();
          }}
          onFocus={onSelect}
          className="block outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
        >
          <span className="block truncate text-sm font-medium">{draft.title}</span>
          <span className="block truncate text-[13px] text-muted-foreground">
            {stage === "attention" ? <span className="text-[#c45a39]">{draft.scheduleError} · </span> : null}
            {text ? snippet(text, 140) : "Nothing written yet"}
          </span>
        </Link>
      </div>
      <div className="relative flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
        {draft.imageCount ? (
          <span className="flex items-center gap-1 max-sm:hidden">
            <ImageIcon className="size-3" /> {draft.imageCount}
          </span>
        ) : null}
        <span className="tabular-nums max-sm:hidden">{EVENT_TYPE_LABELS[draft.formData.event.type]}</span>
        <span className={cn("tabular-nums transition-opacity", !swipe && "group-hover:opacity-0")}>{rowMeta(draft)}</span>
        {!swipe ? (
          <div className="absolute right-0 flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            <RowAction label="Schedule" keys="s" onClick={onSchedule} icon={CalendarClock} />
            <RowAction label="Duplicate" keys="d" onClick={onDuplicate} icon={Copy} />
            <RowAction label="Delete" keys="⌫" onClick={onDelete} icon={Trash2} destructive />
          </div>
        ) : null}
      </div>
    </div>
  );

  if (!swipe) return <li id={`draft-row-${draft.id}`}>{body}</li>;

  // Phones: swipe right to schedule, left to delete.
  return (
    <li id={`draft-row-${draft.id}`} className="relative overflow-hidden">
      <div
        className="absolute inset-0 flex items-center justify-between px-5 text-sm font-medium text-white"
        style={{ background: dx >= 0 ? "#378fe9" : "#df704d" }}
        aria-hidden
      >
        <span className={cn("flex items-center gap-1.5 transition-opacity", dx > 24 ? "opacity-100" : "opacity-0")}>
          <CalendarClock className="size-4" /> Schedule
        </span>
        <span className={cn("flex items-center gap-1.5 transition-opacity", dx < -24 ? "opacity-100" : "opacity-0")}>
          Delete <Trash2 className="size-4" />
        </span>
      </div>
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.5}
        dragSnapToOrigin
        onDragStart={() => (dragged.current = true)}
        onDrag={(_, info) => setDx(info.offset.x)}
        onClickCapture={(e) => {
          // The tap that ends a swipe shouldn't also open the draft.
          if (dragged.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDragEnd={(_, info) => {
          setTimeout(() => (dragged.current = false), 60);
          setDx(0);
          if (info.offset.x > 90) onSchedule();
          else if (info.offset.x < -90) onDelete();
        }}
        className="relative touch-pan-y"
      >
        {body}
      </motion.div>
    </li>
  );
}

function RowAction({
  label,
  keys,
  icon: Icon,
  onClick,
  destructive,
}: {
  label: string;
  keys: string;
  icon: typeof Trash2;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          onClick={onClick}
          className={cn("bg-card/80 backdrop-blur", destructive && "hover:text-destructive")}
        >
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2">
        {label} <Keys keys={keys} />
      </TooltipContent>
    </Tooltip>
  );
}

/** The selected draft, read like a post, with its facts and actions. */
function Peek({
  draft,
  onSchedule,
  onDuplicate,
  onDelete,
}: {
  draft: DraftSummary;
  onSchedule: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { settings } = useApp();
  const stage = draftStage(draft);
  const { event, people, experience } = draft.formData;
  const facts = [
    event.name && ["Event", event.name],
    event.date && ["When", format(new Date(`${event.date}T00:00:00`), "d MMM yyyy")],
    event.location && ["Where", event.location],
    people.thanks.length > 0 && ["Thanks", people.thanks.join(", ")],
  ].filter(Boolean) as [string, string][];

  return (
    <Panel key={draft.id} className="app-enter" bodyClassName="flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <StagePill stage={stage} label={stageLabel(draft)} />
        <span className="text-xs text-muted-foreground">edited {formatRelative(draft.updatedAt)}</span>
      </div>
      <div className="max-h-[calc(100dvh-20rem)] overflow-y-auto px-4 py-4">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">{draft.title}</h2>
        {draft.finalContent ? (
          <div className="mt-3 rounded-[14px] bg-muted/50 p-3.5">
            <p className="mb-2 flex items-center gap-2 text-xs">
              <span className="flex size-6 items-center justify-center rounded-full bg-[#378fe9] text-[10px] font-semibold text-white">
                {(settings.displayName || "You").slice(0, 1).toUpperCase()}
              </span>
              <span className="font-medium">{settings.displayName || "You"}</span>
            </p>
            <p className="text-[13px] leading-5 break-words whitespace-pre-line">{draft.finalContent}</p>
          </div>
        ) : (
          <p className="mt-3 text-[13px] leading-5 break-words whitespace-pre-line text-foreground/80">
            {experience.whatHappened || <span className="text-muted-foreground italic">No notes yet.</span>}
          </p>
        )}
        {facts.length ? (
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="truncate">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t p-3">
        <Button size="sm" className="rounded-full" asChild>
          <Link href={`/create?draft=${draft.id}`}>
            <PenLine /> {stage === "idea" ? "Write it" : "Open"}
          </Link>
        </Button>
        {stage !== "idea" ? (
          <Button size="sm" variant="ghost" onClick={onSchedule}>
            <CalendarClock /> {stage === "scheduled" ? "Reschedule" : "Schedule"}
          </Button>
        ) : null}
        <Button size="icon-sm" variant="ghost" onClick={onDuplicate} aria-label="Duplicate">
          <Copy />
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={onDelete} aria-label="Delete" className="ml-auto hover:text-destructive">
          <Trash2 />
        </Button>
      </div>
    </Panel>
  );
}

function EmptyDrafts() {
  return (
    <Panel className="app-enter">
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-[18px] bg-[#f5bb5c] text-neutral-900 shadow-md" style={{ rotate: "-8deg" }}>
          <FileText className="size-7" strokeWidth={2.25} />
        </span>
        <p className="mt-2 text-lg font-semibold tracking-[-0.02em]">No drafts yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Capture a moment from Home (or press <Keys keys="m" className="inline-flex" />), or start a full post.
        </p>
        <Button className="mt-2 rounded-full" asChild>
          <Link href="/create">
            <PenLine /> Write your first post
          </Link>
        </Button>
      </div>
    </Panel>
  );
}
