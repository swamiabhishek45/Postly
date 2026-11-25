"use client";

import { useMemo } from "react";
import { AlertCircle, Check, Copy, Hash, Redo2, RotateCcw, TriangleAlert, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useClipboard } from "@/hooks/use-clipboard";
import { checkPostQuality } from "@/lib/content/quality";
import { countCharacters, countWords, hasHashtag, LINKEDIN_FOLD_CHARS, LINKEDIN_POST_LIMIT, toggleHashtag } from "@/lib/content/text";
import type { PostVariation } from "@/types";

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onClick} disabled={disabled} aria-label={label}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function PostEditor({
  variation,
  content,
  onType,
  onApply,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  busy,
  avoidPhrases,
}: {
  variation: PostVariation;
  content: string;
  /** Plain typing: the browser's own undo handles keystrokes. */
  onType: (content: string) => void;
  /** Programmatic change that should be undoable (hashtag toggle, reset). */
  onApply: (content: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  busy: boolean;
  avoidPhrases: string[];
}) {
  const { copied, copy } = useClipboard();
  const characters = countCharacters(content);
  const words = countWords(content);
  const issues = useMemo(() => checkPostQuality(content, avoidPhrases), [content, avoidPhrases]);
  const over = characters > LINKEDIN_POST_LIMIT;
  const edited = content !== variation.original;

  return (
    <div
      id="variation-panel"
      role="tabpanel"
      aria-labelledby={`variation-tab-${variation.key}`}
      className="overflow-hidden rounded-xl border bg-card focus-within:border-ring/60 focus-within:ring-3 focus-within:ring-ring/15"
    >
      <div className="flex items-center justify-between gap-2 border-b px-2 py-1.5 pl-3.5 sm:pl-4">
        <p className="min-w-0 truncate text-[13px] text-muted-foreground">
          <span className="font-medium text-foreground">{variation.title}</span>
          {edited ? " · edited" : ""}
        </p>
        <div className="flex items-center">
          <IconButton label="Undo" onClick={onUndo} disabled={!canUndo || busy}>
            <Undo2 />
          </IconButton>
          <IconButton label="Redo" onClick={onRedo} disabled={!canRedo || busy}>
            <Redo2 />
          </IconButton>
          <IconButton label="Reset to the AI version" onClick={() => onApply(variation.original)} disabled={!edited || busy}>
            <RotateCcw />
          </IconButton>
          <Button type="button" variant="ghost" size="sm" onClick={() => copy(content)} disabled={!content.trim()} className="ml-1">
            {copied ? <Check className="text-success" /> : <Copy />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>

      <div className="relative">
        <label htmlFor="post-content" className="sr-only">
          Post text
        </label>
        <textarea
          id="post-content"
          value={content}
          onChange={(e) => onType(e.target.value)}
          readOnly={busy}
          spellCheck
          className={cn(
            "block min-h-[260px] w-full resize-y bg-transparent px-3.5 py-3.5 text-base sm:min-h-[340px] sm:px-4 sm:py-4 sm:text-[15px] leading-relaxed outline-none [field-sizing:content] placeholder:text-muted-foreground",
            busy && "text-muted-foreground",
          )}
          placeholder="Write your post…"
        />
        {busy ? (
          <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-b from-transparent via-brand-soft/30 to-transparent" aria-hidden />
        ) : null}
      </div>

      {variation.hashtags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t px-4 py-2.5">
          <Hash className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="sr-only">Suggested hashtags, click to add or remove:</span>
          {variation.hashtags.map((tag) => {
            const active = hasHashtag(content, tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                disabled={busy}
                onClick={() => onApply(toggleHashtag(content, tag))}
                className={cn(
                  "h-6 rounded-md border px-2 text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                  active
                    ? "border-brand/30 bg-brand-soft text-brand"
                    : "border-dashed border-input text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                )}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-3 tabular-nums">
          <span className={cn(over && "font-medium text-destructive")}>
            {characters.toLocaleString()} / {LINKEDIN_POST_LIMIT.toLocaleString()} characters
          </span>
          <span>{words} words</span>
        </span>
        <span>
          {characters > LINKEDIN_FOLD_CHARS ? `First ~${LINKEDIN_FOLD_CHARS} characters show before "…more"` : "Fits above the fold"}
        </span>
      </div>

      {issues.length > 0 ? (
        <ul className="flex flex-col gap-1 border-t px-4 py-2.5" aria-label="Writing checks">
          {issues.map((issue) => (
            <li key={issue.id} className={cn("flex items-start gap-2 text-xs", issue.severity === "error" ? "text-destructive" : "text-foreground/70")}>
              {issue.severity === "error" ? (
                <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
              ) : (
                <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" aria-hidden />
              )}
              {issue.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
