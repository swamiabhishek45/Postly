"use client";

import { AlignLeft, Briefcase, Flag, Loader2, Minimize2, MessageCircle, Scissors, Sparkles, Type } from "lucide-react";
import { cn } from "@/lib/utils";
import { REFINE_ACTIONS, type RefineAction } from "@/lib/ai/prompts";

const ICONS: Record<RefineAction, React.ComponentType<{ className?: string }>> = {
  shorter: Minimize2,
  engaging: Sparkles,
  hook: Type,
  natural: MessageCircle,
  professional: Briefcase,
  ending: Flag,
  trim: Scissors,
  simplify: AlignLeft,
};

const ORDER: RefineAction[] = ["hook", "natural", "shorter", "engaging", "professional", "ending", "trim", "simplify"];

export function AIActions({
  running,
  disabled,
  onRun,
}: {
  running: RefineAction | null;
  disabled?: boolean;
  onRun: (action: RefineAction) => void;
}) {
  return (
    <div className="rounded-xl border bg-card">
      <div className="flex items-center justify-between border-b px-4 py-2.5">
        <h3 className="text-[13px] font-medium">Refine with AI</h3>
        <span className="text-xs text-muted-foreground">You can undo any change</span>
      </div>
      <div className="grid grid-cols-1 gap-1 p-1.5 min-[480px]:grid-cols-2">
        {ORDER.map((action) => {
          const Icon = ICONS[action];
          const isRunning = running === action;
          return (
            <button
              key={action}
              type="button"
              disabled={disabled || running !== null}
              onClick={() => onRun(action)}
              className={cn(
                "flex h-9 items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-foreground/80 transition-colors outline-none",
                "hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40",
                "disabled:pointer-events-none disabled:opacity-50",
                isRunning && "bg-brand-soft text-foreground opacity-100!",
              )}
            >
              {isRunning ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-brand" />
              ) : (
                <Icon className="size-3.5 shrink-0 text-muted-foreground" />
              )}
              <span className="truncate">{REFINE_ACTIONS[action].label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
