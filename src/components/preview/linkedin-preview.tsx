"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Earth, Ellipsis, MessageSquareText, Repeat2, SendHorizontal, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EventImage } from "@/types";

/** LinkedIn's own system font stack, so line breaks and the fold look like the real feed. */
const FEED_FONT = {
  fontFamily:
    '-apple-system, system-ui, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Fira Sans", Ubuntu, Oxygen, "Oxygen Sans", Cantarell, "Droid Sans", "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Lucida Grande", Helvetica, Arial, sans-serif',
};

const TOKEN_RE = /(#[\p{L}\p{M}\p{N}_]+|https?:\/\/[^\s]+)/gu;

function RichText({ text }: { text: string }) {
  const parts = text.split(TOKEN_RE);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="font-semibold text-[#0a66c2]">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "You"
  );
}

function ImageGrid({ images }: { images: EventImage[] }) {
  if (images.length === 0) return null;
  const shown = images.slice(0, images.length > 4 ? 4 : images.length);
  const extra = images.length - shown.length;

  if (shown.length === 1) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={shown[0]!.dataUrl} alt={shown[0]!.name} className="max-h-[520px] w-full bg-[#f3f2ef] object-contain" />
    );
  }

  return (
    <div className={cn("grid gap-0.5", shown.length === 2 ? "grid-cols-2" : "grid-cols-2 grid-rows-[auto_auto]")}>
      {shown.map((image, i) => (
        <div
          key={image.id}
          className={cn(
            "relative overflow-hidden bg-[#f3f2ef]",
            shown.length === 3 && i === 0 ? "col-span-2 aspect-[2/1]" : "aspect-square",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.dataUrl} alt={image.name} className="size-full object-cover" />
          {extra > 0 && i === shown.length - 1 ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-2xl font-semibold text-white">+{extra}</div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function LinkedInPreview({
  content,
  name,
  headline,
  avatarUrl,
  images,
  device = "desktop",
}: {
  content: string;
  name: string;
  headline: string;
  avatarUrl?: string | null;
  images: EventImage[];
  device?: "desktop" | "mobile";
}) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);

  // Re-measure the fold whenever the text or width changes.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const measure = () => setOverflowing(el.scrollHeight - el.clientHeight > 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [content, device, expanded]);

  const displayName = name.trim() || "Your Name";
  const displayHeadline = headline.trim() || "Add your headline in Settings";

  const actions = [
    { icon: ThumbsUp, label: "Like" },
    { icon: MessageSquareText, label: "Comment" },
    { icon: Repeat2, label: "Repost" },
    { icon: SendHorizontal, label: "Send" },
  ];

  return (
    <article
      style={FEED_FONT}
      aria-label="LinkedIn post preview"
      className={cn(
        "mx-auto w-full overflow-hidden rounded-lg border border-black/[0.08] bg-white text-[rgba(0,0,0,0.9)] shadow-[0_0_0_1px_rgba(0,0,0,0.02)] transition-[max-width] duration-300",
        device === "mobile" ? "max-w-[375px]" : "max-w-[555px]",
      )}
    >
      <header className="flex items-start gap-2 px-4 pt-3">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="size-12 shrink-0 rounded-full object-cover" />
        ) : (
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#d0d8e2] text-base font-semibold text-[#56687a]">
            {initials(displayName)}
          </div>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold">{displayName}</p>
          <p className="line-clamp-1 text-xs text-[rgba(0,0,0,0.6)]">{displayHeadline}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-[rgba(0,0,0,0.6)]">
            Now <span aria-hidden>•</span> <Earth className="size-3" aria-label="Public" />
          </p>
        </div>
        <Ellipsis className="size-5 shrink-0 text-[rgba(0,0,0,0.6)]" aria-hidden />
      </header>

      <div className="relative px-4 pt-2 pb-2">
        {content.trim() ? (
          <>
            <div
              ref={textRef}
              className={cn("text-sm leading-5 break-words whitespace-pre-wrap", !expanded && "max-h-[60px] overflow-hidden")}
            >
              <RichText text={content} />
            </div>
            {!expanded && overflowing ? (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="absolute right-4 bottom-2 bg-white pl-6 text-sm leading-5 text-[rgba(0,0,0,0.6)] [background:linear-gradient(to_right,transparent,white_1.25rem)] hover:text-[#0a66c2] hover:underline"
              >
                …more
              </button>
            ) : null}
            {expanded ? (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="mt-1 text-sm text-[rgba(0,0,0,0.6)] hover:text-[#0a66c2] hover:underline"
              >
                show less
              </button>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-[rgba(0,0,0,0.4)] italic">Your post will appear here.</p>
        )}
      </div>

      <ImageGrid images={images} />

      <div className="mx-4 border-t border-black/[0.08]" />
      <div className="flex items-center justify-around px-2 py-1" aria-hidden>
        {actions.map(({ icon: Icon, label }) => (
          <span key={label} className="flex items-center gap-1.5 rounded px-2 py-3 text-sm font-semibold text-[rgba(0,0,0,0.6)] sm:px-3">
            <Icon className="size-5" strokeWidth={1.75} />
            <span className={device === "mobile" ? "hidden" : "hidden min-[420px]:inline"}>{label}</span>
          </span>
        ))}
      </div>
    </article>
  );
}
