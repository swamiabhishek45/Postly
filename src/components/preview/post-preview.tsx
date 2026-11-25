"use client";

import { useState } from "react";
import { ArrowLeft, BatteryFull, Monitor, Moon, Signal, Smartphone, Sun, Wifi } from "lucide-react";
import { cn } from "@/lib/utils";
import { FEED_FONT, LinkedInPreview, type LinkedInPreviewProps } from "./linkedin-preview";

type Device = "mobile" | "desktop";
type Mode = "light" | "dark";

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; icon: React.ComponentType<{ className?: string }> }[];
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg bg-muted p-0.5">
      {options.map(({ value: v, label: optionLabel, icon: Icon }) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          aria-label={optionLabel}
          title={optionLabel}
          onClick={() => onChange(v)}
          className={cn(
            "flex size-8 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
            value === v ? "bg-background text-foreground shadow-sm ring-1 ring-black/5 dark:ring-white/10" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}

/** Placeholder posts under the real one, so the phone screen reads as a feed. */
function FeedSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-3 py-4" aria-hidden>
      <div className="flex items-center gap-3">
        <span className="size-10 shrink-0 rounded-full bg-(--li-skeleton)" />
        <div className="flex flex-1 flex-col gap-1.5">
          <span className="h-2.5 w-3/5 rounded-full bg-(--li-skeleton)" />
          <span className="h-2.5 w-2/5 rounded-full bg-(--li-skeleton)" />
        </div>
      </div>
      <span className="h-2.5 w-full rounded-full bg-(--li-skeleton)" />
      <span className="h-2.5 w-2/3 rounded-full bg-(--li-skeleton)" />
    </div>
  );
}

function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[320px]">
      {/* Side buttons */}
      <span className="absolute top-[110px] -left-[3px] h-8 w-[3px] rounded-l bg-[#2a2a2c]" aria-hidden />
      <span className="absolute top-[160px] -left-[3px] h-14 w-[3px] rounded-l bg-[#2a2a2c]" aria-hidden />
      <span className="absolute top-[140px] -right-[3px] h-20 w-[3px] rounded-r bg-[#2a2a2c]" aria-hidden />

      <div className="rounded-[46px] bg-[#1c1c1e] p-[10px] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.35)] ring-1 ring-black/40">
        <div style={FEED_FONT} className="relative flex aspect-[9/19.2] flex-col overflow-hidden rounded-[36px] bg-(--li-canvas) text-(--li-text)">
          {/* Status bar */}
          <div className="relative flex h-11 shrink-0 items-center justify-between bg-(--li-card) px-7 text-[13px] font-semibold">
            <span>9:41</span>
            <span className="absolute top-2 left-1/2 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-black" aria-hidden />
            <span className="flex items-center gap-1" aria-hidden>
              <Signal className="size-3.5" strokeWidth={2.5} />
              <Wifi className="size-3.5" strokeWidth={2.5} />
              <BatteryFull className="size-4" strokeWidth={2} />
            </span>
          </div>
          {/* App bar */}
          <div className="flex h-10 shrink-0 items-center gap-3 border-b border-(--li-border) bg-(--li-card) px-3 text-[14px] font-semibold">
            <ArrowLeft className="size-[18px]" aria-hidden /> Post
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</div>
          {/* Home indicator */}
          <span className="pointer-events-none absolute bottom-2 left-1/2 h-1 w-28 -translate-x-1/2 rounded-full bg-(--li-text) opacity-80" aria-hidden />
        </div>
      </div>
    </div>
  );
}

/**
 * The post as it will look on LinkedIn: in a phone, or in the desktop feed,
 * in LinkedIn's light or dark mode.
 */
export function PostPreview({
  defaultDevice = "mobile",
  title = "LinkedIn preview",
  ...post
}: Omit<LinkedInPreviewProps, "device" | "flush" | "className"> & { defaultDevice?: Device; title?: string }) {
  const [device, setDevice] = useState<Device>(defaultDevice);
  const [mode, setMode] = useState<Mode>("light");

  return (
    <section aria-label={title} className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center justify-between gap-3 border-b px-3 py-2.5 sm:px-4">
        <h2 className="truncate text-[13px] font-medium">{title}</h2>
        <div className="flex shrink-0 items-center gap-2">
          <Segmented
            label="Preview device"
            value={device}
            onChange={setDevice}
            options={[
              { value: "mobile", label: "Phone preview", icon: Smartphone },
              { value: "desktop", label: "Desktop preview", icon: Monitor },
            ]}
          />
          <Segmented
            label="LinkedIn theme"
            value={mode}
            onChange={setMode}
            options={[
              { value: "light", label: "Light mode", icon: Sun },
              { value: "dark", label: "Dark mode", icon: Moon },
            ]}
          />
        </div>
      </div>

      <div className={cn(mode === "dark" ? "li-dark" : "li-light", "bg-muted/30 p-3 sm:p-4")}>
        {device === "mobile" ? (
          <div className="py-4">
            <PhoneFrame>
              <LinkedInPreview {...post} device="mobile" flush />
              <FeedSkeleton />
            </PhoneFrame>
          </div>
        ) : (
          <div className="flex min-h-[420px] items-center justify-center rounded-xl bg-(--li-canvas) px-3 py-10 sm:px-8">
            <LinkedInPreview {...post} device="desktop" className="max-w-[555px]" />
          </div>
        )}
      </div>
    </section>
  );
}
