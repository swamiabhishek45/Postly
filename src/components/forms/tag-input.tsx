"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Chip input for short plain-text values (names, organisations, phrases).
 * Enter or comma adds; Backspace on an empty input removes the last chip;
 * pasting "Aman, Aditya" adds both.
 */
export function TagInput({
  id,
  value,
  onChange,
  placeholder,
  max = 20,
  maxLength = 80,
  invalid,
  ariaDescribedBy,
}: {
  id?: string;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  max?: number;
  maxLength?: number;
  invalid?: boolean;
  ariaDescribedBy?: string;
}) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const full = value.length >= max;

  const add = (raw: string) => {
    const items = raw
      .split(/[,\n]/)
      .map((s) => s.trim().slice(0, maxLength))
      .filter(Boolean);
    if (!items.length) return;
    const seen = new Set(value.map((v) => v.toLowerCase()));
    const next = [...value];
    for (const item of items) {
      if (next.length >= max) break;
      if (seen.has(item.toLowerCase())) continue;
      seen.add(item.toLowerCase());
      next.push(item);
    }
    onChange(next);
    setDraft("");
  };

  return (
    <div
      className={cn(
        "flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-1.5 text-base transition-colors md:text-sm",
        "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
        invalid && "border-destructive ring-destructive/20",
      )}
      onClick={() => inputRef.current?.focus()}
    >
      {value.map((item, index) => (
        <span
          key={`${item}-${index}`}
          className="inline-flex h-6 items-center gap-1 rounded-md bg-secondary pr-1 pl-2 text-[13px] text-secondary-foreground"
        >
          {item}
          <button
            type="button"
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation();
              onChange(value.filter((_, i) => i !== index));
            }}
            aria-label={`Remove ${item}`}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        ref={inputRef}
        value={draft}
        disabled={full}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          const next = e.target.value;
          if (next.includes(",")) add(next);
          else setDraft(next);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => add(draft)}
        onPaste={(e) => {
          const text = e.clipboardData.getData("text");
          if (/[,\n]/.test(text)) {
            e.preventDefault();
            add(text);
          }
        }}
        placeholder={full ? `Limit of ${max} reached` : value.length ? "" : placeholder}
        className="h-6 min-w-32 flex-1 bg-transparent px-1 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
      />
    </div>
  );
}
