"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  FileText,
  GalleryHorizontalEnd,
  Home,
  Keyboard,
  LayoutTemplate,
  Lightbulb,
  PenLine,
  Search,
  Send,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useApp, useDrafts } from "@/components/providers/app-provider";
import { useOpenAccount } from "@/components/account/account";
import { draftStage, STAGE_META } from "@/lib/drafts/insights";
import { TEMPLATES } from "@/lib/templates";

export const NAV_SHORTCUTS = [
  { keys: "g h", href: "/dashboard", label: "Home", icon: Home },
  { keys: "g d", href: "/drafts", label: "Drafts", icon: FileText },
  { keys: "g c", href: "/calendar", label: "Calendar", icon: CalendarDays },
  { keys: "g p", href: "/published", label: "Published", icon: Send },
  { keys: "g t", href: "/templates", label: "Templates", icon: LayoutTemplate },
] as const;

interface Command {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
  color?: string;
  keys?: string;
  run: () => void;
}

/** True when the key press belongs to a text field, so single-key shortcuts must stay out of the way. */
function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.closest("[role=dialog]") !== null;
}

/**
 * ⌘K command menu plus the app's single-key shortcuts:
 * c new post, m capture a moment, g + letter to jump, ? for the list.
 */
export function CommandMenu({
  open,
  onOpenChange,
  onCapture,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCapture: () => void;
}) {
  const router = useRouter();
  const { sync } = useApp();
  const { drafts } = useDrafts();
  const openAccount = useOpenAccount();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [help, setHelp] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  // Global shortcuts.
  useEffect(() => {
    let leader: number | null = null;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (leader !== null && Date.now() - leader < 1200) {
        leader = null;
        const nav = NAV_SHORTCUTS.find((s) => s.keys === `g ${e.key.toLowerCase()}`);
        if (nav) {
          e.preventDefault();
          router.push(nav.href);
        }
        return;
      }
      leader = null;
      if (e.key === "g") leader = Date.now();
      else if (e.key === "c") {
        e.preventDefault();
        router.push("/create");
      } else if (e.key === "m") {
        e.preventDefault();
        onCapture();
      } else if (e.key === "?") {
        e.preventDefault();
        setHelp(true);
      } else if (e.key === "/") {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange, onCapture, router]);

  const commands = useMemo<Command[]>(() => {
    const go = (href: string) => () => router.push(href);
    const list: Command[] = [
      { id: "new", group: "Create", label: "New post", icon: PenLine, keys: "c", run: go("/create") },
      { id: "moment", group: "Create", label: "Capture a moment", hint: "Save it now, write it later", icon: Lightbulb, keys: "m", run: onCapture },
      { id: "carousel", group: "Create", label: "New carousel", icon: GalleryHorizontalEnd, run: go("/carousel") },
      ...NAV_SHORTCUTS.map((s) => ({ id: s.href, group: "Go to", label: s.label, icon: s.icon, keys: s.keys, run: go(s.href) })),
      { id: "preferences", group: "Go to", label: "Preferences", hint: "In your account", icon: SlidersHorizontal, run: () => openAccount("preferences") },
      ...TEMPLATES.map((t) => ({
        id: `template:${t.slug}`,
        group: "Start from a template",
        label: t.name,
        hint: t.description,
        icon: LayoutTemplate,
        run: go(`/create?template=${t.slug}`),
      })),
      ...drafts
        .filter((d) => d.status !== "published")
        .map((d) => {
          const stage = STAGE_META[draftStage(d)];
          return {
            id: `draft:${d.id}`,
            group: "Drafts",
            label: d.title,
            hint: stage.label,
            color: stage.color,
            icon: FileText,
            run: go(`/create?draft=${d.id}`),
          };
        }),
      { id: "shortcuts", group: "Help", label: "Keyboard shortcuts", icon: Keyboard, keys: "?", run: () => setHelp(true) },
    ];
    return list;
  }, [drafts, onCapture, router, openAccount]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const recent = commands.filter((c) => c.group === "Drafts").slice(0, 5);
      return [...commands.filter((c) => c.group === "Create" || c.group === "Go to"), ...recent];
    }
    return commands.filter((c) => `${c.label} ${c.hint ?? ""} ${c.group}`.toLowerCase().includes(q)).slice(0, 30);
  }, [commands, query]);

  // Hovering a draft row in the menu starts loading it.
  const current = visible[Math.min(active, visible.length - 1)];
  useEffect(() => {
    if (current?.id.startsWith("draft:")) sync.prefetchDraft(current.id.slice(6));
  }, [current, sync]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (command: Command | undefined) => {
    if (!command) return;
    onOpenChange(false);
    command.run();
  };

  let lastGroup = "";

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next);
          if (!next) {
            setQuery("");
            setActive(0);
          }
        }}
      >
        <DialogContent showCloseButton={false} className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Command menu</DialogTitle>
          <DialogDescription className="sr-only">Search pages, drafts and actions</DialogDescription>
          <div className="flex items-center gap-2.5 border-b px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((i) => Math.min(i + 1, visible.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  run(current);
                }
              }}
              placeholder="Search drafts, pages, templates…"
              aria-label="Search commands"
              role="combobox"
              aria-expanded
              aria-controls="command-list"
              aria-activedescendant={current ? `cmd-${current.id}` : undefined}
              className="h-13 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
            />
            <kbd className="hidden rounded border px-1.5 py-0.5 text-[11px] text-muted-foreground sm:block">esc</kbd>
          </div>
          <ul ref={listRef} id="command-list" role="listbox" className="max-h-[min(60vh,420px)] overflow-y-auto p-1.5">
            {visible.length === 0 ? <li className="px-3 py-8 text-center text-sm text-muted-foreground">Nothing matches “{query}”.</li> : null}
            {visible.map((command, index) => {
              const header = command.group !== lastGroup ? command.group : null;
              lastGroup = command.group;
              const Icon = command.icon;
              return (
                <li key={command.id} role="presentation">
                  {header ? <p className="px-2.5 pt-2.5 pb-1 text-[11px] font-medium text-muted-foreground">{header}</p> : null}
                  <div
                    id={`cmd-${command.id}`}
                    role="option"
                    aria-selected={index === active}
                    data-index={index}
                    onMouseMove={() => setActive(index)}
                    onClick={() => run(command)}
                    className={cn(
                      "flex h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-sm",
                      index === active ? "bg-accent text-accent-foreground" : "text-foreground/85",
                    )}
                  >
                    {command.color ? (
                      <span className="flex size-4 items-center justify-center">
                        <span className="size-2 rounded-full" style={{ background: command.color }} />
                      </span>
                    ) : (
                      <Icon className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1 truncate">
                      {command.label}
                      {command.hint ? <span className="ml-2 text-xs text-muted-foreground">{command.hint}</span> : null}
                    </span>
                    {command.keys ? <Keys keys={command.keys} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Work without the mouse. Shortcuts are off while you type in a field.</DialogDescription>
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-6 gap-y-2.5 text-sm">
            {[
              ["Command menu", "⌘ k"],
              ["New post", "c"],
              ["Capture a moment", "m"],
              ...NAV_SHORTCUTS.map((s) => [`Go to ${s.label}`, s.keys]),
              ["Drafts: move up / down", "k j"],
              ["Drafts: open", "↵"],
              ["Drafts: schedule", "s"],
              ["Drafts: duplicate", "d"],
              ["Drafts: delete", "⌫"],
              ["This list", "?"],
            ].map(([label, keys]) => (
              <div key={label} className="contents">
                <dt className="text-foreground/85">{label}</dt>
                <dd>
                  <Keys keys={keys!} />
                </dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Keys({ keys, className }: { keys: string; className?: string }) {
  return (
    <span className={cn("flex shrink-0 items-center gap-1", className)}>
      {keys.split(" ").map((k, i) => (
        <kbd key={i} className="min-w-5 rounded border bg-background px-1 py-px text-center font-sans text-[11px] text-muted-foreground">
          {k}
        </kbd>
      ))}
    </span>
  );
}
