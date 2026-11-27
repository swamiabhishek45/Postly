"use client";

import Link from "next/link";
import { format } from "date-fns";
import { ImageIcon } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { StagePill } from "@/components/shared/panel";
import { draftStage } from "@/lib/drafts/insights";
import { formatRelative, snippet } from "@/lib/format";
import { EVENT_TYPE_LABELS } from "@/lib/validations/post-form";
import type { DraftSummary } from "@/types";

/** "Scheduled · 3 Dec, 09:00", "Written", … for a draft. */
export function stageLabel(draft: DraftSummary): string | undefined {
  const stage = draftStage(draft);
  if (stage === "scheduled" && draft.scheduledAt) {
    return draft.status === "publishing" ? "Publishing…" : `Scheduled · ${format(new Date(draft.scheduledAt), "d MMM, HH:mm")}`;
  }
  return undefined;
}

/** A draft as a small sheet of paper: what it says, where it is, when it was touched. */
export function DraftCard({ draft }: { draft: DraftSummary }) {
  const { sync } = useApp();
  const text = draft.finalContent || draft.formData.experience.whatHappened;
  const stage = draftStage(draft);

  return (
    <Link
      href={`/create?draft=${draft.id}`}
      onPointerEnter={() => sync.prefetchDraft(draft.id)}
      onFocus={() => sync.prefetchDraft(draft.id)}
      className="group relative flex min-h-44 flex-col gap-3 rounded-[18px] bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/5 transition-[translate,box-shadow] duration-300 ease-[var(--ease-out)] outline-none hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.25)] focus-visible:ring-3 focus-visible:ring-ring/40 dark:ring-white/5"
    >
      <div className="flex items-center justify-between gap-2">
        <StagePill stage={stage} label={stageLabel(draft)} />
        <span className="text-[11px] text-muted-foreground">{formatRelative(draft.updatedAt)}</span>
      </div>
      <div className="min-w-0">
        <h3 className="truncate text-[15px] font-semibold tracking-[-0.01em]">{draft.title}</h3>
        <p className="mt-1 line-clamp-3 text-[13px] leading-5 break-words text-foreground/70">
          {text ? snippet(text, 200) : <span className="text-muted-foreground italic">Nothing written yet</span>}
        </p>
      </div>
      <div className="mt-auto flex items-center gap-2 text-xs text-muted-foreground">
        <span>{EVENT_TYPE_LABELS[draft.formData.event.type]}</span>
        {draft.imageCount > 0 ? (
          <span className="flex items-center gap-1">
            <ImageIcon className="size-3" /> {draft.imageCount}
          </span>
        ) : null}
      </div>
    </Link>
  );
}
