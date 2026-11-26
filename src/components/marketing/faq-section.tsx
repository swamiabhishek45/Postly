"use client";

import { useId, useState } from "react";
import { Mail, MessageCircle, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal, RevealGroup } from "@/components/marketing/motion";
import { IconTile, StackedTitle } from "@/components/marketing/stacked-title";
import { cn } from "@/lib/utils";

// TODO: replace with the real support inbox.
const SUPPORT_EMAIL = "abhishekswami1435@gmail.com";

export type FaqItem = { q: string; a: string };

/** Two columns: a big title with a contact card on the left, a numbered accordion on the right. One answer open at a time. */
export function FaqSection({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  return (
    <RevealGroup as="section" id="faq" className="scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <StackedTitle
            className="text-5xl sm:text-6xl"
            lead={<>Questions,</>}
            rest={<>answered <IconTile icon={MessageCircle} className="rotate-[6deg] bg-[#378fe9] text-white" /></>}
          />
          <Reveal as="p" delay={260} rise={8} className="mt-5 max-w-sm text-lg leading-relaxed text-pretty text-muted-foreground">
            Everything you might want to know before your first post.
          </Reveal>
          <Reveal delay={240} rise={12} className="mt-8 max-w-sm rounded-3xl bg-neutral-100 p-5">
            <p className="text-sm font-semibold">Still have a question?</p>
            <p className="mt-2 text-sm text-muted-foreground">Write to us and we will help you get set up.</p>
            <Button className="mt-4 h-10 rounded-full bg-neutral-900 px-4 text-white hover:bg-neutral-800" asChild>
              <a href={`mailto:${SUPPORT_EMAIL}`}>
                <Mail /> Email support
              </a>
            </Button>
          </Reveal>
        </div>

        <Reveal delay={200} rise={16} className="flex flex-col gap-2">
          {items.map((item, i) => {
            const isOpen = open === i;
            const panelId = `${baseId}-panel-${i}`;
            const buttonId = `${baseId}-button-${i}`;
            return (
              <div
                key={item.q}
                className={cn(
                  "rounded-3xl border transition-[background-color,border-color,box-shadow] duration-300 ease-(--ease-out)",
                  isOpen ? "border-neutral-200 bg-white shadow-[0_8px_30px_-12px_rgba(0,0,0,0.12)]" : "border-transparent bg-neutral-100 hover:bg-neutral-200/70",
                )}
              >
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full cursor-pointer items-center gap-4 rounded-3xl px-6 py-5 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="w-6 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                    <span className="flex-1 text-base font-medium sm:text-lg">{item.q}</span>
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-200",
                        isOpen ? "bg-neutral-900 text-white" : "bg-white text-neutral-900",
                      )}
                    >
                      {isOpen ? <X className="size-4" /> : <Plus className="size-4" />}
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-300 ease-(--ease-out) motion-reduce:transition-none",
                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="overflow-hidden" inert={!isOpen}>
                    <p className="pr-16 pb-6 pl-16 text-[15px] leading-relaxed text-muted-foreground">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </Reveal>
      </div>
    </RevealGroup>
  );
}
