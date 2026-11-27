"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Bold,
  Copy,
  Hash,
  Italic,
  List,
  ListOrdered,
  Redo2,
  RotateCcw,
  Smile,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RewriteMenu } from "@/components/editor/ai-actions";
import { toggleLinePrefix, toggleTextStyle, type LinePrefix } from "@/lib/content/format";
import type { RefineAction } from "@/lib/ai/prompts";
import { useClipboard } from "@/hooks/use-clipboard";
import { checkPostQuality, findTells, type TellRange } from "@/lib/content/quality";
import { countCharacters, countWords, foldIndex, LINKEDIN_POST_LIMIT } from "@/lib/content/text";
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
  refining,
  onRefine,
  refineDisabled,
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
  refining: RefineAction | null;
  onRefine: (action: RefineAction) => void;
  refineDisabled?: boolean;
}) {
  const { copy } = useClipboard();
  const characters = countCharacters(content);
  const words = countWords(content);
  const issues = useMemo(() => checkPostQuality(content, avoidPhrases), [content, avoidPhrases]);
  const tells = useMemo(() => findTells(content, avoidPhrases), [content, avoidPhrases]);
  const highlightRef = useRef<HTMLDivElement>(null);
  const over = characters > LINKEDIN_POST_LIMIT;
  const edited = content !== variation.original;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<[number, number] | null>(null);
  const fold = useFoldPoint(textareaRef, content);
  const foldRef = useRef<HTMLDivElement>(null);

  // After a formatting change lands, put the selection back around the changed text.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    const sel = pendingSelection.current;
    if (!el || !sel) return;
    pendingSelection.current = null;
    el.focus();
    el.setSelectionRange(sel[0], sel[1]);
  }, [content]);

  /** Replace [start, end) with `text`, as one undoable change, and select the result. */
  function replaceRange(start: number, end: number, text: string) {
    pendingSelection.current = [start, start + text.length];
    onApply(content.slice(0, start) + text + content.slice(end));
  }

  function applyStyle(style: "bold" | "italic") {
    const el = textareaRef.current;
    if (!el) return;
    let { selectionStart: start, selectionEnd: end } = el;
    // Nothing selected: style the word under the cursor.
    if (start === end) {
      while (start > 0 && !/\s/.test(content[start - 1]!)) start--;
      while (end < content.length && !/\s/.test(content[end]!)) end++;
      if (start === end) return;
    }
    replaceRange(start, end, toggleTextStyle(content.slice(start, end), style));
  }

  function applyPrefix(prefix: LinePrefix) {
    const el = textareaRef.current;
    if (!el) return;
    // Work on whole lines: from the start of the first selected line to the end of the last.
    const start = content.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const nextBreak = content.indexOf("\n", el.selectionEnd);
    const end = nextBreak === -1 ? content.length : nextBreak;
    replaceRange(start, end, toggleLinePrefix(content.slice(start, end), prefix));
  }

  function insertAtCursor(text: string) {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? content.length;
    const end = el?.selectionEnd ?? content.length;
    pendingSelection.current = [start + text.length, start + text.length];
    onApply(content.slice(0, start) + text + content.slice(end));
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "b" || key === "i") {
      e.preventDefault();
      applyStyle(key === "b" ? "bold" : "italic");
    }
  }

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
          <ActionButton
            type="button"
            variant="ghost"
            size="sm"
            icon={Copy}
            doneLabel="Copied"
            onAction={async () => {
              if (!(await copy(content))) throw new Error("copy failed");
            }}
            disabled={!content.trim()}
            className="ml-1"
          >
            Copy
          </ActionButton>
        </div>
      </div>

      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b px-1.5 py-1">
        <IconButton label="Bold (Ctrl+B)" onClick={() => applyStyle("bold")} disabled={busy}>
          <Bold />
        </IconButton>
        <IconButton label="Italic (Ctrl+I)" onClick={() => applyStyle("italic")} disabled={busy}>
          <Italic />
        </IconButton>
        <IconButton label="Bulleted list" onClick={() => applyPrefix("bullet")} disabled={busy}>
          <List />
        </IconButton>
        <IconButton label="Numbered list" onClick={() => applyPrefix("number")} disabled={busy}>
          <ListOrdered />
        </IconButton>
        <IconButton label="Arrow list" onClick={() => applyPrefix("arrow")} disabled={busy}>
          <ArrowRight />
        </IconButton>
        <EmojiButton disabled={busy} onPick={insertAtCursor} />
        <IconButton label="Add a hashtag" onClick={() => insertAtCursor("#")} disabled={busy}>
          <Hash />
        </IconButton>
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <RewriteMenu running={refining} onRun={onRefine} disabled={refineDisabled} />
      </div>

      <div className="relative">
        <label htmlFor="post-content" className="sr-only">
          Post text
        </label>
        {fold ? <FoldShade ref={foldRef} content={content} cut={fold.cut} /> : null}
        {tells.length ? <TellHighlights ref={highlightRef} content={content} tells={tells} /> : null}
        <textarea
          ref={textareaRef}
          id="post-content"
          value={content}
          onKeyDown={onKeyDown}
          onScroll={(e) => {
            if (highlightRef.current) highlightRef.current.scrollTop = e.currentTarget.scrollTop;
            if (foldRef.current) foldRef.current.scrollTop = e.currentTarget.scrollTop;
          }}
          onChange={(e) => onType(e.target.value)}
          readOnly={busy}
          spellCheck
          className={cn(
            "relative block min-h-[260px] w-full resize-y bg-transparent outline-none [field-sizing:content] placeholder:text-muted-foreground sm:min-h-[340px]",
            TEXT_BOX,
            busy && "text-muted-foreground",
          )}
          placeholder="Write your post…"
        />
        {fold ? (
          <div aria-hidden className="pointer-events-none absolute" style={{ left: fold.x, top: fold.y, height: fold.height }}>
            <span className="absolute inset-y-0 left-0 w-0.5 -translate-x-1/2 rounded-full bg-brand" />
            <span className="absolute bottom-full left-0 -translate-x-1/2 rounded-md bg-brand px-1.5 py-px text-[10px] leading-4 font-medium whitespace-nowrap text-white shadow-sm">
              …more
            </span>
          </div>
        ) : null}
        {busy ? (
          <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-b from-transparent via-brand-soft/30 to-transparent" aria-hidden />
        ) : null}
      </div>


      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-3 tabular-nums">
          <span className={cn(over && "font-medium text-destructive")}>
            {characters.toLocaleString()} / {LINKEDIN_POST_LIMIT.toLocaleString()} characters
          </span>
          <span>{words} words</span>
        </span>
      </div>

      {issues.length > 0 || tells.length > 0 ? (
        <ul className="flex flex-col gap-1 border-t px-4 py-2.5" aria-label="Writing checks">
          {tells.length ? (
            <li className="flex items-center gap-2 text-xs text-foreground/70">
              <span className="h-3 w-5 shrink-0 rounded-sm bg-[#f5bb5c]/35 underline decoration-[#e0952a] decoration-wavy" aria-hidden />
              {tells.length === 1 ? "1 phrase" : `${tells.length} phrases`} highlighted in the text may read as AI-written.
            </li>
          ) : null}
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

/**
 * A copy of the text behind the textarea, with invisible glyphs and a marker under each
 * AI tell. It wraps exactly like the textarea (same box and type), so the marks line up.
 */
function TellHighlights({ ref, content, tells }: { ref: React.Ref<HTMLDivElement>; content: string; tells: TellRange[] }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const tell of tells) {
    if (tell.start > at) parts.push(content.slice(at, tell.start));
    parts.push(
      <mark key={tell.start} title={tell.reason} className="rounded-[3px] bg-[#f5bb5c]/35 text-transparent underline decoration-[#e0952a] decoration-wavy decoration-from-font underline-offset-4">
        {content.slice(tell.start, tell.end)}
      </mark>,
    );
    at = tell.end;
  }
  parts.push(content.slice(at), "\u200b");
  return (
    <div
      ref={ref}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden break-words whitespace-pre-wrap text-transparent select-none", TEXT_BOX)}
    >
      {parts}
    </div>
  );
}

/** Behind the textarea: shades the text LinkedIn hides behind "…more", so the cut is visible while writing. */
function FoldShade({ ref, content, cut }: { ref: React.Ref<HTMLDivElement>; content: string; cut: number }) {
  return (
    <div
      ref={ref}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden break-words whitespace-pre-wrap text-transparent select-none", TEXT_BOX)}
    >
      {content.slice(0, cut)}
      <span className="rounded-[3px] bg-muted-foreground/10 box-decoration-clone">{content.slice(cut)}</span>
      {"\u200b"}
    </div>
  );
}

/** Shared by the textarea and its hidden copy, so both wrap lines identically. */
const TEXT_BOX = "px-3.5 py-3.5 text-base sm:px-4 sm:py-4 sm:text-[15px] leading-relaxed";

/**
 * Where LinkedIn's "…more" cut falls: the character index foldIndex() returns, and where that
 * character sits inside the textarea's box; null when the post is short enough to show in full.
 * Measured with an off-screen copy of the textarea, since a textarea can't report where a character sits.
 */
function useFoldPoint(ref: React.RefObject<HTMLTextAreaElement | null>, content: string) {
  const [point, setPoint] = useState<{ cut: number; x: number; y: number; height: number } | null>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  useLayoutEffect(() => {
    const el = ref.current;
    const cut = foldIndex(content);
    if (!el || cut === null || !width) {
      setPoint(null);
      return;
    }
    const mirror = document.createElement("div");
    const cs = getComputedStyle(el);
    for (const prop of ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "paddingTop", "paddingLeft", "paddingRight", "boxSizing"] as const) {
      mirror.style[prop] = cs[prop];
    }
    Object.assign(mirror.style, { position: "absolute", visibility: "hidden", top: "0", left: "-9999px", width: `${el.clientWidth}px`, whiteSpace: "pre-wrap", overflowWrap: "break-word" });
    mirror.textContent = content.slice(0, cut);
    const marker = document.createElement("span");
    marker.textContent = "\u200b";
    mirror.appendChild(marker);
    document.body.appendChild(mirror);
    const next = { cut, x: marker.offsetLeft, y: marker.offsetTop - el.scrollTop, height: marker.offsetHeight };
    document.body.removeChild(mirror);
    setPoint(next);
  }, [ref, content, width]);

  return point;
}

const EMOJIS = ["🚀", "🎉", "🙌", "👏", "💡", "🔥", "✅", "📌", "👉", "🤝", "🙏", "💪", "📈", "🎯", "✨", "🧠", "💬", "📣", "🏆", "❤️", "😊", "😅", "🤔", "👀"];

function EmojiButton({ disabled, onPick }: { disabled?: boolean; onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label="Add an emoji">
              <Smile />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Add an emoji</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className="w-auto p-1.5" onCloseAutoFocus={(e) => e.preventDefault()}>
        <div className="grid grid-cols-8 gap-0.5">
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`Insert ${emoji}`}
              onClick={() => {
                onPick(emoji);
                setOpen(false);
              }}
              className="grid size-8 place-items-center rounded-md text-lg transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
            >
              {emoji}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
