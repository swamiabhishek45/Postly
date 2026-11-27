import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { STAGE_META, type DraftStage } from "@/lib/drafts/insights";

/**
 * The landing page's framed card: a soft tinted frame around a white sheet.
 * `title` and `action` render a small header inside the frame, above the sheet.
 */
export function Panel({
  title,
  action,
  className,
  bodyClassName,
  children,
  as: Tag = "section",
  ...rest
}: {
  title?: React.ReactNode;
  action?: { href: string; label: string };
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
  as?: "section" | "div";
} & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  return (
    <Tag className={cn("rounded-[24px] bg-muted/60 p-1.5 ring-1 ring-black/[0.03] dark:bg-muted/40 dark:ring-white/5", className)} {...rest}>
      {title || action ? (
        <div className="flex items-center justify-between gap-3 px-3 pt-1.5 pb-2.5">
          <h2 className="text-sm font-medium">{title}</h2>
          {action ? (
            <Link href={action.href} className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">
              {action.label} <ArrowRight className="size-3" />
            </Link>
          ) : null}
        </div>
      ) : null}
      <div className={cn("rounded-[18px] bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/5 dark:ring-white/5", bodyClassName)}>{children}</div>
    </Tag>
  );
}

/** A coloured dot and label for a draft's stage. */
export function StagePill({ stage, label, className }: { stage: DraftStage; label?: string; className?: string }) {
  const meta = STAGE_META[stage];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75", className)}>
      <span className="size-1.5 rounded-full" style={{ background: meta.color }} aria-hidden />
      {label ?? meta.label}
    </span>
  );
}
