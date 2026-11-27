"use client";

import { AlignLeft, Briefcase, ChevronDown, Flag, Loader2, Minimize2, MessageCircle, Scissors, Sparkles, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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

/** "Rewrite" toolbar button: a menu of AI rewrites for the whole post. */
export function RewriteMenu({
  running,
  disabled,
  onRun,
}: {
  running: RefineAction | null;
  disabled?: boolean;
  onRun: (action: RefineAction) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled || running !== null}
          className="group gap-1.5 data-[state=open]:bg-muted"
        >
          {running ? <Loader2 className="animate-spin text-brand" /> : <Sparkles className="text-brand" />}
          {running ? "Rewriting…" : "Rewrite"}
          <ChevronDown className="size-3.5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="w-64 rounded-xl p-1.5">
        <DropdownMenuLabel className="px-2.5 pt-1.5 pb-1">The whole post</DropdownMenuLabel>
        {ORDER.map((action) => {
          const Icon = ICONS[action];
          return (
            <DropdownMenuItem key={action} onSelect={() => onRun(action)} className={cn("gap-2.5 rounded-lg px-2.5 py-2 text-[14px]")}>
              <Icon className="size-4 text-muted-foreground" />
              {REFINE_ACTIONS[action].label}
            </DropdownMenuItem>
          );
        })}
        <p className="px-2.5 pt-1.5 pb-1 text-[11px] text-muted-foreground">You can undo any change.</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
