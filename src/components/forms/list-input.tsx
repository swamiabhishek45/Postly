"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Ordered list of longer single-line values (highlights, URLs).
 * Rows are edited in place; clearing a row removes it on blur, so the value never contains blanks.
 */
export function ListInput({
  id,
  value,
  onChange,
  placeholder,
  addLabel,
  max = 10,
  maxLength = 240,
  type = "text",
  itemErrors,
}: {
  id?: string;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  addLabel: string;
  max?: number;
  maxLength?: number;
  type?: "text" | "url";
  itemErrors?: (string | undefined)[];
}) {
  const [draft, setDraft] = useState("");

  const commitDraft = () => {
    const item = draft.trim();
    if (!item || value.length >= max) return;
    onChange([...value, item]);
    setDraft("");
  };

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {value.map((item, index) => (
            <li key={index} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="w-4 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{index + 1}</span>
                <Input
                  type={type}
                  value={item}
                  maxLength={maxLength}
                  aria-label={`${addLabel} ${index + 1}`}
                  aria-invalid={itemErrors?.[index] ? true : undefined}
                  onChange={(e) => onChange(value.map((v, i) => (i === index ? e.target.value : v)))}
                  onBlur={(e) => {
                    if (!e.target.value.trim()) onChange(value.filter((_, i) => i !== index));
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                  aria-label={`Remove item ${index + 1}`}
                >
                  <X />
                </Button>
              </div>
              {itemErrors?.[index] ? <p className="pl-6 text-xs text-destructive">{itemErrors[index]}</p> : null}
            </li>
          ))}
        </ol>
      ) : null}

      {value.length < max ? (
        <div className="flex items-center gap-2">
          <span className="w-4 shrink-0" aria-hidden />
          <Input
            id={id}
            type={type}
            value={draft}
            maxLength={maxLength}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitDraft();
              }
            }}
            onBlur={commitDraft}
          />
          <Button type="button" variant="outline" size="icon-sm" onClick={commitDraft} disabled={!draft.trim()} aria-label={addLabel}>
            <Plus />
          </Button>
        </div>
      ) : (
        <p className="pl-6 text-xs text-muted-foreground">Limit of {max} reached.</p>
      )}
    </div>
  );
}
