"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  FileText,
  HardDrive,
  Home,
  LayoutTemplate,
  LogOut,
  Menu,
  PenLine,
  Send,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApp } from "@/components/providers/app-provider";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

const NAV = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/create", label: "New Post", icon: PenLine },
  { href: "/drafts", label: "My Drafts", icon: FileText },
  { href: "/published", label: "Published Posts", icon: Send },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm text-sidebar-foreground/80 transition-colors",
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
              active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
            )}
          >
            <Icon
              className={cn("size-4 shrink-0 text-muted-foreground transition-colors", active && "text-foreground")}
              aria-hidden
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function AccountFooter() {
  const { config } = useApp();

  if (config.storage === "local") {
    return (
      <div className="flex items-center gap-1 pr-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-2 text-xs text-muted-foreground" tabIndex={0}>
              <HardDrive className="size-3.5 shrink-0" aria-hidden />
              <span>Local mode · saved in this browser</span>
            </div>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-60">
            Supabase isn&apos;t configured, so drafts and settings are stored in this browser only. See Settings for setup.
          </TooltipContent>
        </Tooltip>
        <ThemeToggle />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-md px-2.5 py-1.5">
      <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-medium uppercase">
        {config.user?.email?.[0] ?? "?"}
      </div>
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{config.user?.email}</span>
      <ThemeToggle />
      <form action="/auth/signout" method="post">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="submit" variant="ghost" size="icon-xs" aria-label="Sign out">
              <LogOut />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Sign out</TooltipContent>
        </Tooltip>
      </form>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 lg:flex">
        <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-1.5" aria-label="Content Studio home">
          <Logo />
        </Link>
        <NavLinks />
        <div className="mt-auto border-t border-sidebar-border pt-3">
          <AccountFooter />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/85 px-4 backdrop-blur lg:hidden">
          <Link href="/dashboard" aria-label="Content Studio home">
            <Logo />
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open navigation">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-sidebar p-3">
              <SheetHeader className="px-1.5 pb-4">
                <SheetTitle asChild>
                  <div>
                    <Logo />
                  </div>
                </SheetTitle>
              </SheetHeader>
              <NavLinks onNavigate={() => setOpen(false)} />
              <div className="mt-auto border-t border-sidebar-border pt-3">
                <AccountFooter />
              </div>
            </SheetContent>
          </Sheet>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
