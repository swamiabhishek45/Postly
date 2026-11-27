"use client";

import { useLayoutEffect, useRef, useState } from "react";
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
    <div className="mt-2 flex flex-col gap-3 bg-(--li-card) px-4 py-4" aria-hidden>
      <div className="flex items-center gap-2">
        <span className="size-12 shrink-0 rounded-full bg-(--li-skeleton)" />
        <div className="flex flex-1 flex-col gap-2">
          <span className="h-3 w-3/5 rounded-full bg-(--li-skeleton)" />
          <span className="h-3 w-2/5 rounded-full bg-(--li-skeleton)" />
        </div>
      </div>
      <span className="h-3 w-full rounded-full bg-(--li-skeleton)" />
      <span className="h-3 w-full rounded-full bg-(--li-skeleton)" />
      <span className="h-3 w-2/3 rounded-full bg-(--li-skeleton)" />
    </div>
  );
}

/**
 * iPhone 17 geometry, in points. One CSS pixel is one iOS point, so the post
 * inside wraps exactly as it would on the real 6.3" screen (1206 × 2622 px at 3×).
 */
const IPHONE_17 = {
  screenWidth: 402,
  screenHeight: 874,
  screenRadius: 62,
  bezel: 12,
  statusBarHeight: 62,
  island: { width: 126, height: 37, top: 11 },
  homeIndicator: { width: 139, height: 5, bottom: 8 },
} as const;
const PHONE_WIDTH = IPHONE_17.screenWidth + IPHONE_17.bezel * 2;
/** LinkedIn's "← Post" bar under the status bar. */
const APP_BAR_HEIGHT = 44;
/** How wide the phone is drawn at most; it shrinks further to fit narrow panels. */
const PHONE_DISPLAY_WIDTH = 350;

function PhoneFrame({
  children,
  width,
  grow = false,
}: {
  children: React.ReactNode;
  /** A fixed drawn width; otherwise it fits its container. */
  width?: number;
  /**
   * Make the screen as tall as its content instead of scrolling inside it. A scroll area inside the
   * page traps a finger on a phone (the page stops scrolling once the finger lands on the preview).
   */
  grow?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);
  const [fittedScale, setScale] = useState(PHONE_DISPLAY_WIDTH / PHONE_WIDTH);
  const scale = width ? width / PHONE_WIDTH : fittedScale;

  // Draw the real-size phone, scaled down as a whole, so line breaks match the device.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || width) return;
    const measure = () => setScale(Math.min(PHONE_DISPLAY_WIDTH, box.clientWidth) / PHONE_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [width]);

  // Layout sizes ignore the scale transform, so this is the content's height in phone points.
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content || !grow) return;
    const measure = () => setContentHeight(content.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [grow]);

  const { screenRadius, bezel, statusBarHeight, island, homeIndicator, screenWidth } = IPHONE_17;
  const screenHeight = grow ? Math.max(IPHONE_17.screenHeight, statusBarHeight + APP_BAR_HEIGHT + contentHeight) : IPHONE_17.screenHeight;
  const phoneHeight = screenHeight + bezel * 2;

  return (
    <div ref={boxRef} className={width ? undefined : "w-full"}>
      <div className="relative mx-auto" style={{ width: PHONE_WIDTH * scale, height: phoneHeight * scale }}>
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: PHONE_WIDTH, height: phoneHeight, transform: `scale(${scale})` }}
        >
          {/* Side buttons: action button and volume on the left, side button on the right. */}
          <span className="absolute top-[150px] -left-[4px] h-[34px] w-[4px] rounded-l-sm bg-[#3a3a3c]" aria-hidden />
          <span className="absolute top-[210px] -left-[4px] h-[62px] w-[4px] rounded-l-sm bg-[#3a3a3c]" aria-hidden />
          <span className="absolute top-[284px] -left-[4px] h-[62px] w-[4px] rounded-l-sm bg-[#3a3a3c]" aria-hidden />
          <span className="absolute top-[230px] -right-[4px] h-[96px] w-[4px] rounded-r-sm bg-[#3a3a3c]" aria-hidden />

          <div
            className="size-full bg-[#0b0b0c] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.45)] ring-[3px] ring-[#2c2c2e]"
            style={{ padding: bezel, borderRadius: screenRadius + bezel }}
          >
            <div
              style={{ ...FEED_FONT, width: screenWidth, height: screenHeight, borderRadius: screenRadius }}
              className="relative flex flex-col overflow-hidden bg-(--li-canvas) text-(--li-text)"
            >
              {/* Status bar */}
              <div className="relative grid shrink-0 grid-cols-[1fr_auto_1fr] items-center bg-(--li-card)" style={{ height: statusBarHeight }}>
                <span className="pl-2 text-center text-[17px] font-semibold tracking-tight">9:41</span>
                <span style={{ width: island.width }} aria-hidden />
                <span
                  className="absolute left-1/2 -translate-x-1/2 rounded-full bg-black"
                  style={{ top: island.top, width: island.width, height: island.height }}
                  aria-hidden
                />
                <span className="flex items-center justify-center gap-[6px] pr-2" aria-hidden>
                  <Signal className="size-[18px]" strokeWidth={2.75} />
                  <Wifi className="size-[18px]" strokeWidth={2.75} />
                  <BatteryFull className="size-[26px]" strokeWidth={1.75} />
                </span>
              </div>
              {/* App bar */}
              <div style={{ height: APP_BAR_HEIGHT }} className="flex shrink-0 items-center gap-4 border-b border-(--li-border) bg-(--li-card) px-4 text-[17px] font-semibold">
                <ArrowLeft className="size-6" aria-hidden /> Post
              </div>
              <div
                className={cn(
                  "min-h-0 flex-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                  grow ? "overflow-hidden" : "overflow-y-auto overscroll-contain",
                )}
              >
                <div ref={contentRef}>
                  {children}
                  <div style={{ height: 34 }} aria-hidden />
                </div>
              </div>
              {/* Home indicator */}
              <span
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-(--li-text)"
                style={{ width: homeIndicator.width, height: homeIndicator.height, bottom: homeIndicator.bottom }}
                aria-hidden
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A LinkedIn post on an iPhone 17, drawn `width` pixels wide, in LinkedIn's light mode. For showcases. */
export function PhonePostMockup({ width, ...post }: Omit<LinkedInPreviewProps, "device" | "flush" | "className"> & { width: number }) {
  return (
    <div className="li-light">
      <PhoneFrame width={width}>
        <LinkedInPreview {...post} device="mobile" flush />
        <FeedSkeleton />
      </PhoneFrame>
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
          <div className="py-2">
            <PhoneFrame grow>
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
