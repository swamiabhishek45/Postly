"use client";

import Link from "next/link";
import { format } from "date-fns";
import { CalendarClock, Copy, ImageIcon, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatRelative, snippet } from "@/lib/format";
import { EVENT_TYPE_LABELS } from "@/lib/validations/post-form";
import { VARIATION_LABELS, type DraftSummary } from "@/types";

export function DraftStatusBadge({ draft, generated }: { draft: DraftSummary; generated: boolean }) {
  const { status, scheduledAt, scheduleError } = draft;
  if (status === "published") return <Badge className="bg-success/10 text-success hover:bg-success/10">Published</Badge>;
  if (status === "publishing") return <Badge className="bg-brand-soft text-brand hover:bg-brand-soft">Publishing…</Badge>;
  if (status === "scheduled" && scheduledAt) {
    return (
      <Badge className="bg-brand-soft text-brand hover:bg-brand-soft dark:bg-brand/20 dark:text-blue-200">
        <CalendarClock /> {format(new Date(scheduledAt), "d MMM, HH:mm")}
      </Badge>
    );
  }
  if (scheduleError) return <Badge className="bg-destructive/10 text-destructive hover:bg-destructive/10">Schedule failed</Badge>;
  if (generated) return <Badge variant="secondary">Generated</Badge>;
  return <Badge variant="outline">Details only</Badge>;
}

export function DraftCard({
  draft,
  onDuplicate,
  onDelete,
}: {
  draft: DraftSummary;
  onDuplicate?: (draft: DraftSummary) => void;
  onDelete?: (draft: DraftSummary) => void;
}) {
  const text = draft.finalContent || draft.formData.experience.whatHappened;
  const generated = draft.generatedVariations.length > 0;

  return (
    <article className="group relative flex flex-col gap-3 rounded-xl border bg-card p-4 transition-[border-color,box-shadow] hover:border-foreground/20 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-medium">
            <Link href={`/create?draft=${draft.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/40">
              {draft.title}
            </Link>
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {EVENT_TYPE_LABELS[draft.formData.event.type]} · edited {formatRelative(draft.updatedAt)}
          </p>
        </div>
        {onDuplicate || onDelete ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="relative z-10 -mt-1 -mr-1 max-sm:size-9" aria-label={`Actions for ${draft.title}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/create?draft=${draft.id}`}>
                  <Pencil /> Edit
                </Link>
              </DropdownMenuItem>
              {onDuplicate ? (
                <DropdownMenuItem onSelect={() => onDuplicate(draft)}>
                  <Copy /> Duplicate
                </DropdownMenuItem>
              ) : null}
              {onDelete ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => onDelete(draft)}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <p className="line-clamp-3 min-h-[3.75rem] text-[13px] leading-5 break-words text-foreground/75">
        {text ? snippet(text, 220) : <span className="text-muted-foreground italic">No content yet</span>}
      </p>

      <div className="mt-auto flex flex-wrap items-center gap-1.5">
        <DraftStatusBadge draft={draft} generated={generated} />
        {draft.selectedVariation ? <Badge variant="outline">{VARIATION_LABELS[draft.selectedVariation]}</Badge> : null}
        {draft.imageCount > 0 ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <ImageIcon className="size-3" /> {draft.imageCount}
          </span>
        ) : null}
      </div>
    </article>
  );
}
