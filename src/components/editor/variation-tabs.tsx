"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { countCharacters } from "@/lib/content/text";
import { VARIATION_LABELS, type PostVariation, type VariationKey } from "@/types";

export function VariationTabs({
  variations,
  selected,
  onSelect,
}: {
  variations: PostVariation[];
  selected: VariationKey;
  onSelect: (key: VariationKey) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  return (
    <div role="tablist" aria-label="Post variations" className="grid grid-cols-3 gap-1.5 rounded-xl border bg-muted/50 p-1">
      {variations.map((variation, index) => {
        const active = variation.key === selected;
        const edited = variation.content !== variation.original;
        return (
          <button
            key={variation.key}
            ref={(el) => {
              refs.current[index] = el;
            }}
            role="tab"
            type="button"
            id={`variation-tab-${variation.key}`}
            aria-selected={active}
            aria-controls="variation-panel"
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(variation.key)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const next = (index + (e.key === "ArrowRight" ? 1 : -1) + variations.length) % variations.length;
              onSelect(variations[next]!.key);
              refs.current[next]?.focus();
            }}
            className={cn(
              "flex min-w-0 flex-col items-start gap-0.5 rounded-lg px-2 py-2 text-left sm:px-3 transition-[background-color,box-shadow] outline-none",
              "focus-visible:ring-3 focus-visible:ring-ring/40",
              active ? "bg-background shadow-sm ring-1 ring-black/[0.06] dark:bg-card dark:ring-white/10" : "hover:bg-background/60",
            )}
          >
            <span className="flex w-full items-center gap-1.5">
              <span className={cn("truncate text-[13px] font-medium", !active && "text-foreground/75")}>{VARIATION_LABELS[variation.key]}</span>
              {edited ? <span className="size-1.5 rounded-full bg-brand" aria-label="edited" title="Edited" /> : null}
            </span>
            <span className="w-full truncate text-xs text-muted-foreground" title={variation.title}>
              <span className="hidden sm:inline">{variation.title}</span>
              <span className="sm:hidden">{countCharacters(variation.content).toLocaleString()} chars</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
