"use client";

import { useEffect, useRef, useState } from "react";
import type { VariantProps } from "class-variance-authority";
import { Check, Loader2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, type buttonVariants } from "./button";

type Phase = "idle" | "loading" | "done";

export type ActionButtonProps = Omit<React.ComponentProps<"button">, "children"> &
  VariantProps<typeof buttonVariants> & {
    /** The idle icon. Without one, the spinner and check slide in beside the label. */
    icon?: LucideIcon;
    children: React.ReactNode;
    /** Shown while the action runs, e.g. "Saving…". Defaults to the idle label. */
    busyLabel?: React.ReactNode;
    /** Shown for a moment after `onAction` succeeds, e.g. "Saved". Without it there is no done state. */
    doneLabel?: React.ReactNode;
    /** Work the button waits on. Resolving shows the done state; rejecting returns to idle (the caller reports the error). */
    onAction?: (event: React.MouseEvent<HTMLButtonElement>) => unknown;
    /** Busy because of work started elsewhere (a dialog's own pending state, a long generation). */
    busy?: boolean;
    doneMs?: number;
  };

// Icons share one fixed slot and labels share one grid cell, so nothing shifts as they swap:
// the outgoing layer fades out, the incoming one fades in just after.
const LAYER = "transition-opacity ease-out motion-reduce:transition-none";
const shown = (on: boolean) => (on ? "opacity-100 delay-150 duration-300" : "opacity-0 duration-150");

/**
 * A key that sinks while it works, then settles into a green done state:
 * icon → spinner → check in place, label → busy label → done label.
 */
export function ActionButton({
  icon: Icon,
  children,
  busyLabel,
  doneLabel,
  onAction,
  onClick,
  busy = false,
  doneMs = 1600,
  className,
  variant = "default",
  ...props
}: ActionButtonProps) {
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const phase: Phase = busy || running ? "loading" : done ? "done" : "idle";
  const idle = phase === "idle";
  const loading = phase === "loading";
  const finished = phase === "done";

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    // Busy or showing "done": a keyboard press shouldn't start it again.
    if (!idle) return;
    onClick?.(event);
    if (!onAction || event.defaultPrevented) return;
    setRunning(true);
    try {
      await onAction(event);
      if (!alive.current) return;
      if (doneLabel !== undefined) {
        setDone(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setDone(false), doneMs);
      }
    } catch {
      // The action shows its own error; the button just becomes pressable again.
    } finally {
      if (alive.current) setRunning(false);
    }
  };

  const filled = variant === "default";

  return (
    <Button
      {...props}
      variant={variant}
      data-phase={phase}
      aria-busy={loading || undefined}
      aria-disabled={!idle || undefined}
      onClick={handleClick}
      className={cn(
        !idle && "pointer-events-none",
        finished && (filled ? "bg-success text-white hover:bg-success" : "text-success hover:text-success"),
        className,
      )}
    >
      <span className="sr-only" aria-live="polite">
        {loading ? (busyLabel ?? "Working…") : finished ? doneLabel : ""}
      </span>

      <span
        aria-hidden
        className={cn(
          "relative h-4 shrink-0 transition-[width,margin] duration-300 ease-(--key-ease) motion-reduce:transition-none",
          // No idle icon: the slot opens only while there is a spinner or check to show.
          !Icon && idle ? "-mr-1.5 w-0" : "w-4",
        )}
      >
        {Icon ? (
          <span className={cn("absolute inset-0 grid place-items-center", LAYER, shown(idle))}>
            <Icon />
          </span>
        ) : null}
        <span className={cn("absolute inset-0 grid place-items-center", LAYER, shown(loading))}>
          <Loader2 className="animate-spin motion-reduce:animate-none" />
        </span>
        <span className={cn("absolute inset-0 grid place-items-center", LAYER, shown(finished))}>
          <Check strokeWidth={2.75} />
        </span>
      </span>

      <span className="grid">
        <span aria-hidden={!idle} className={cn("col-start-1 row-start-1 text-center", LAYER, shown(idle))}>
          {children}
        </span>
        <span aria-hidden={!loading} className={cn("col-start-1 row-start-1 text-center", LAYER, shown(loading))}>
          {busyLabel ?? children}
        </span>
        {doneLabel !== undefined ? (
          <span aria-hidden={!finished} className={cn("col-start-1 row-start-1 text-center", LAYER, shown(finished))}>
            {doneLabel}
          </span>
        ) : null}
      </span>
    </Button>
  );
}
