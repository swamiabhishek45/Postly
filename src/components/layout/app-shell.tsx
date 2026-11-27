"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  CalendarDays,
  Cloud,
  CloudOff,
  FileText,
  GalleryHorizontalEnd,
  HardDrive,
  Home,
  LayoutTemplate,
  Loader2,
  Menu,
  PenLine,
  Plus,
  Search,
  Send,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApp, useDrafts, useSyncStatus } from "@/components/providers/app-provider";
import { CaptureBox } from "@/components/capture/quick-capture";
import { AccountButton, AccountProvider } from "@/components/account/account";
import { BillingProvider, useBilling } from "@/components/billing/billing-provider";
import { CREDIT_PACK } from "@/lib/billing/plans";
import { Celebration } from "@/components/shared/celebration";
import { draftStage } from "@/lib/drafts/insights";
import { CommandMenu, Keys } from "./command-menu";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

const NAV = [
  { href: "/dashboard", label: "Home", icon: Home, keys: "g h" },
  { href: "/create", label: "New Post", icon: PenLine, keys: "c" },
  { href: "/drafts", label: "Drafts", icon: FileText, keys: "g d" },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, keys: "g c" },
  { href: "/carousel", label: "Carousels", icon: GalleryHorizontalEnd },
  { href: "/published", label: "Published", icon: Send, keys: "g p" },
  { href: "/templates", label: "Templates", icon: LayoutTemplate, keys: "g t" },
] as const;

/** Editor pages have their own bottom action bar, so the phone tab bar steps aside there. */
const FOCUS_ROUTES = ["/create", "/carousel"];

interface ShellContextValue {
  openCapture: () => void;
  openCommand: () => void;
}

const ShellContext = createContext<ShellContextValue>({ openCapture: () => {}, openCommand: () => {} });

export function useShell() {
  return useContext(ShellContext);
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Sidebar badges: drafts waiting, posts scheduled, and a dot when something failed. */
function useNavCounts() {
  const { drafts } = useDrafts();
  return useMemo(() => {
    let waiting = 0;
    let scheduled = 0;
    let attention = 0;
    for (const d of drafts) {
      const stage = draftStage(d);
      if (stage === "idea" || stage === "written") waiting += 1;
      else if (stage === "scheduled") scheduled += 1;
      else if (stage === "attention") attention += 1;
    }
    return { "/drafts": waiting, "/calendar": scheduled, attention } as Record<string, number>;
  }, [drafts]);
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const counts = useNavCounts();
  const { sync } = useApp();
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon, ...rest }) => {
        const active = isActive(pathname, href);
        const count = counts[href] ?? 0;
        const keys = "keys" in rest ? rest.keys : undefined;
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            onPointerEnter={href === "/drafts" ? () => void sync.revalidate() : undefined}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm text-sidebar-foreground/80 transition-colors lg:h-8",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
              active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
            )}
          >
            <Icon className={cn("size-4 shrink-0 text-muted-foreground transition-colors", active && "text-foreground")} aria-hidden />
            <span className="flex-1">{label}</span>
            {href === "/drafts" && counts.attention ? (
              <span className="size-1.5 rounded-full bg-[#df704d]" aria-label={`${counts.attention} need attention`} />
            ) : null}
            {count ? <span className="text-xs text-muted-foreground tabular-nums">{count}</span> : null}
            {keys && !count ? <Keys keys={keys} className="opacity-0 transition-opacity group-hover:opacity-100 max-lg:hidden" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Whether the local copy matches the server, in a few words. */
function SyncIndicator() {
  const { config } = useApp();
  const status = useSyncStatus();
  if (config.storage === "local") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground" tabIndex={0}>
            <HardDrive className="size-3.5" aria-hidden /> Saved in this browser
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-60">
          Supabase isn&apos;t configured, so drafts and settings are stored in this browser only. See the README for setup.
        </TooltipContent>
      </Tooltip>
    );
  }
  const [Icon, label, tone] = !status.online
    ? [CloudOff, "Offline · showing your saved copy", "text-warning"]
    : status.saving
      ? [Loader2, "Saving…", "text-muted-foreground"]
      : status.error
        ? [CloudOff, "Couldn't refresh", "text-warning"]
        : [Cloud, "Synced", "text-muted-foreground"];
  return (
    <span className={cn("flex items-center gap-1.5 text-xs", tone)} aria-live="polite">
      <Icon className={cn("size-3.5", status.saving && "animate-spin")} aria-hidden /> {label}
    </span>
  );
}

/** Free posts and carousels left, or the credit balance, with a way to buy more. */
function CreditsLine() {
  const { status, openPaywall } = useBilling();
  if (!status) return <div className="h-8" aria-hidden />;
  const free = status.freePostsLeft > 0 || status.freeCarouselsLeft > 0;
  return (
    <button
      type="button"
      onClick={() => openPaywall()}
      className="flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
    >
      <span className="truncate tabular-nums">
        {status.credits > 0
          ? `${status.credits} credits`
          : free
            ? `Free: ${status.freePostsLeft} posts · ${status.freeCarouselsLeft} carousels`
            : "No credits left"}
      </span>
      <span className="shrink-0 font-medium text-foreground">{status.credits > 0 || free ? "Top up" : `Buy · ${CREDIT_PACK.price}`}</span>
    </button>
  );
}

function AccountFooter() {
  const { config } = useApp();
  return (
    <div className="flex flex-col gap-2">
      <CreditsLine />
      <div className="px-2.5">
        <SyncIndicator />
      </div>
      <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5">
        <AccountButton />
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{config.user?.name || config.user?.email}</span>
        <ThemeToggle />
      </div>
    </div>
  );
}

/** Phone navigation: four destinations and a big + in the middle for capturing a moment. The rest live in the header menu. */
function TabBar({ onCapture }: { onCapture: () => void }) {
  const pathname = usePathname();
  const counts = useNavCounts();
  const tabs = [
    { href: "/dashboard", label: "Home", icon: Home },
    { href: "/drafts", label: "Drafts", icon: FileText },
    null,
    { href: "/calendar", label: "Calendar", icon: CalendarDays },
    { href: "/carousel", label: "Carousels", icon: GalleryHorizontalEnd },
  ] as const;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
        {tabs.map((tab) =>
          tab === null ? (
            <div key="capture" className="flex justify-center">
              <button
                type="button"
                onClick={onCapture}
                aria-label="Capture a moment"
                className="flex size-12 -translate-y-2 items-center justify-center rounded-[16px] bg-[#378fe9] text-white shadow-[0_8px_20px_-6px_rgba(55,143,233,0.7)] ring-4 ring-background transition-transform active:scale-95"
              >
                <Plus className="size-6" strokeWidth={2.5} />
              </button>
            </div>
          ) : (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive(pathname, tab.href) ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center gap-0.5 py-1 text-[11px] text-muted-foreground transition-colors",
                isActive(pathname, tab.href) && "font-medium text-foreground",
              )}
            >
              <tab.icon className="size-5" aria-hidden />
              {tab.label}
              {counts[tab.href] ? (
                <span className="absolute top-0 left-1/2 ml-2 min-w-4 rounded-full bg-foreground px-1 text-center text-[10px] leading-4 font-medium text-background tabular-nums">
                  {counts[tab.href]}
                </span>
              ) : null}
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const focusRoute = FOCUS_ROUTES.some((r) => isActive(pathname, r));

  const openCapture = useCallback(() => setCaptureOpen(true), []);
  const openCommand = useCallback(() => setCommandOpen(true), []);
  const shell = useMemo(() => ({ openCapture, openCommand }), [openCapture, openCommand]);

  return (
    <ShellContext.Provider value={shell}>
      <AccountProvider>
      <BillingProvider>
      <div className="flex min-h-dvh">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 lg:flex">
          <Link href="/dashboard" className="mb-5 flex items-center gap-2 px-1.5" aria-label="Postly home">
            <Logo />
          </Link>
          <button
            type="button"
            onClick={openCommand}
            className="mb-4 flex h-8 items-center gap-2 rounded-lg border bg-background px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <Search className="size-3.5" aria-hidden />
            <span className="flex-1 text-left">Search</span>
            <Keys keys="⌘ k" />
          </button>
          <NavLinks />
          <div className="mt-auto border-t border-sidebar-border pt-3">
            <AccountFooter />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/85 px-4 backdrop-blur lg:hidden">
            <Link href="/dashboard" aria-label="Postly home">
              <Logo />
            </Link>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" aria-label="Search" onClick={openCommand}>
                <Search />
              </Button>
              <AccountButton />
              <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
                <Menu />
              </Button>
            </div>
          </header>
          <main className={cn("flex-1", !focusRoute && "pb-24 lg:pb-0")}>{children}</main>
        </div>
      </div>

      {!focusRoute ? <TabBar onCapture={openCapture} /> : null}

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="right" className="w-72 bg-sidebar p-3">
          <SheetHeader className="px-1.5 pb-4">
            <SheetTitle asChild>
              <div>
                <Logo />
              </div>
            </SheetTitle>
            <SheetDescription className="sr-only">Navigation</SheetDescription>
          </SheetHeader>
          <NavLinks onNavigate={() => setMenuOpen(false)} />
          <div className="mt-auto border-t border-sidebar-border pt-3">
            <AccountFooter />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={captureOpen} onOpenChange={setCaptureOpen}>
        <SheetContent side="bottom" className="mx-auto max-w-2xl rounded-t-[28px] px-3 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-6 sm:rounded-[28px]">
          <SheetHeader className="px-2 pb-1">
            <SheetTitle className="text-xl font-semibold tracking-[-0.03em]">What happened?</SheetTitle>
            <SheetDescription>A sentence or two is enough. You can turn it into a post now or later.</SheetDescription>
          </SheetHeader>
          <CaptureBox autoFocus size="md" onSaved={() => setCaptureOpen(false)} />
        </SheetContent>
      </Sheet>

      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} onCapture={openCapture} />
      <Celebration />
      </BillingProvider>
      </AccountProvider>
    </ShellContext.Provider>
  );
}
