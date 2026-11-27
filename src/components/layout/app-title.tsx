import type { LucideIcon } from "lucide-react";
import { TITLE_TYPE } from "@/components/marketing/stacked-title";
import { cn } from "@/lib/utils";

/**
 * The landing page's two-line display title, sized for app pages: the first line
 * in full ink, the second muted, with small tilted icon tiles set into the words.
 */
export function AppTitle({
  lead,
  rest,
  actions,
  className,
}: {
  lead: React.ReactNode;
  rest?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("app-enter mb-8 flex flex-col gap-5 sm:mb-10 md:flex-row md:items-end md:justify-between", className)}>
      <h1 className={cn(TITLE_TYPE, "min-w-0 text-[2rem] text-balance sm:text-[2.6rem]")}>
        <span className="block">{lead}</span>
        {rest ? <span className="block text-muted-foreground/60">{rest}</span> : null}
      </h1>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** An icon tile for an AppTitle, in one of the reaction colours. */
export function TitleTile({ icon: Icon, color, tilt = -6, dark }: { icon: LucideIcon; color: string; tilt?: number; dark?: boolean }) {
  return (
    <span
      aria-hidden
      style={{ background: color, rotate: `${tilt}deg` }}
      className={cn(
        "mx-[0.1em] inline-grid size-[0.78em] -translate-y-[0.06em] place-items-center rounded-[0.2em] align-middle shadow-[0_4px_10px_-4px_rgba(0,0,0,0.3)]",
        dark ? "text-neutral-900" : "text-white",
      )}
    >
      <Icon className="size-[0.46em]" strokeWidth={2.25} />
    </span>
  );
}
