import type { ElementType, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Reveal } from "@/components/marketing/motion";
import { cn } from "@/lib/utils";

/** The display style every big title shares: Geist 600, tight tracking. */
export const TITLE_TYPE = "font-semibold leading-[1.06] tracking-[-0.045em]";

/** A small rounded icon tile set inline with a title's words; scales with the text. */
export function IconTile({ icon: Icon, className }: { icon: LucideIcon; className: string }) {
  return (
    <span
      aria-hidden
      className={cn("mx-[0.1em] inline-grid size-[0.78em] -translate-y-[0.06em] place-items-center rounded-[0.2em] align-middle", className)}
    >
      <Icon className="size-[0.46em]" strokeWidth={2.25} />
    </span>
  );
}

/**
 * A two-line title: the first line in full ink, the second muted, each rising in after the other.
 * Must sit inside a RevealGroup.
 */
export function StackedTitle({
  lead,
  rest,
  as = "h2",
  delay = 0,
  className,
  restClassName = "text-neutral-400",
}: {
  lead: ReactNode;
  rest: ReactNode;
  as?: ElementType;
  delay?: number;
  className?: string;
  /** Colour of the second line; override on dark backgrounds. */
  restClassName?: string;
}) {
  const Tag = as;
  return (
    <Tag className={cn(TITLE_TYPE, "text-balance", className)}>
      <Reveal as="span" delay={delay} rise={16} className="block">
        {lead}
      </Reveal>{" "}
      <Reveal as="span" delay={delay + 120} rise={16} className={cn("block", restClassName)}>
        {rest}
      </Reveal>
    </Tag>
  );
}
