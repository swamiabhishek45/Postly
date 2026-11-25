"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: string;
  /** Marks the field with a star. Every other field is optional. */
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const hintId = htmlFor ? `${htmlFor}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="gap-0.5 text-[13px] font-medium text-foreground">
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden>
            *
          </span>
        ) : null}
        {required ? <span className="sr-only">(required)</span> : null}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormSection({
  id,
  step,
  title,
  description,
  info,
  revealOnError = 0,
  children,
}: {
  id: string;
  step: string;
  title: string;
  description?: string;
  /** Extra context behind an "i" button next to the title. */
  info?: React.ReactNode;
  /** Changes on each failed submit with errors in this section (0 when none), which opens it so they can be fixed. */
  revealOnError?: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const bodyId = `${id}-body`;

  // Re-open on each new failed submit (adjusting state during render, not in an effect).
  const [seenReveal, setSeenReveal] = useState(revealOnError);
  if (revealOnError !== seenReveal) {
    setSeenReveal(revealOnError);
    if (revealOnError > 0) setOpen(true);
  }

  // The section nav links here; open the section when it's the target.
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === `#${id}`) setOpen(true);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [id]);

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 rounded-xl border bg-card">
      <header className={cn("flex items-start gap-3 px-5 py-4 sm:px-6", open && "border-b")}>
        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-secondary text-[11px] font-semibold text-muted-foreground">
          {step}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h2 id={`${id}-title`} className="text-[15px] font-semibold">
              {title}
            </h2>
            {info ? (
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={`About ${title}`}
                    className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    <Info className="size-4" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 text-xs leading-relaxed text-muted-foreground">
                  <p>{info}</p>
                </PopoverContent>
              </Popover>
            ) : null}
          </div>
          {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={bodyId}
          aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
          className="-mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <ChevronDown className={cn("size-4 transition-transform duration-200", !open && "-rotate-90")} />
        </button>
      </header>
      {/* Hidden rather than unmounted, so fields keep their values and registration. */}
      <div id={bodyId} hidden={!open} className="grid grid-cols-1 gap-5 px-5 py-5 sm:px-6">
        {children}
      </div>
    </section>
  );
}
