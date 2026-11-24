"use client";

import { cn } from "@/lib/utils";
import { THEME_OPTIONS } from "@/components/layout/theme-toggle";
import { useTheme } from "@/hooks/use-theme";

/** Theme is a per-device preference, so it's stored in this browser rather than with account settings. */
export function AppearanceCard() {
  const { preference, setTheme } = useTheme();

  return (
    <section id="appearance" className="scroll-mt-24 rounded-xl border bg-card">
      <header className="border-b px-5 py-4 sm:px-6">
        <h2 className="text-[15px] font-semibold">Appearance</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Saved on this device.</p>
      </header>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2 px-5 py-5 sm:px-6">
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
          const selected = preference === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(value)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg border px-2 py-3 text-[13px] transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
                selected ? "border-foreground/60 bg-muted font-medium" : "text-muted-foreground hover:border-foreground/25 hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
