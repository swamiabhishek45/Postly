"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Earth, Ellipsis, Hand, Heart, ImageIcon, MessageSquareText, Repeat2, SendHorizontal, Smile, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EventImage } from "@/types";

/** LinkedIn's own system font stack, so line breaks and the fold look like the real feed. */
export const FEED_FONT = {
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
          <span key={i} className="font-semibold text-(--li-link)">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

/** The member's photo, or LinkedIn's grey default silhouette when there isn't one. */
export function FeedAvatar({ src, className }: { src?: string | null; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" referrerPolicy="no-referrer" className={cn("shrink-0 rounded-full object-cover", className)} />;
  }
  return (
    <span className={cn("block shrink-0 overflow-hidden rounded-full bg-(--li-avatar-bg)", className)} aria-hidden>
      <svg viewBox="0 0 48 48" className="size-full">
        <circle cx="24" cy="19" r="8.5" fill="var(--li-avatar-fg)" />
        <path d="M8 44c1.8-8.6 8.4-13.5 16-13.5S38.2 35.4 40 44z" fill="var(--li-avatar-fg)" />
      </svg>
    </span>
  );
}

function ImageGrid({ images }: { images: EventImage[] }) {
  if (images.length === 0) return null;
  const shown = images.slice(0, images.length > 4 ? 4 : images.length);
  const extra = images.length - shown.length;

  if (shown.length === 1) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={shown[0]!.dataUrl} alt={shown[0]!.name} className="max-h-[520px] w-full bg-(--li-media-bg) object-contain" />
    );
  }

  return (
    <div className={cn("grid gap-0.5", shown.length === 2 ? "grid-cols-2" : "grid-cols-2 grid-rows-[auto_auto]")}>
      {shown.map((image, i) => (
        <div
          key={image.id}
          className={cn(
            "relative overflow-hidden bg-(--li-media-bg)",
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

/** Like, love and celebrate badges, overlapping like LinkedIn's reaction summary. */
function ReactionBadges({ size }: { size: "sm" | "md" }) {
  const badges = [
    { icon: ThumbsUp, bg: "#378fe9" },
    { icon: Heart, bg: "#df704d" },
    { icon: Hand, bg: "#6dae4f" },
  ];
  return (
    <span className="flex items-center" aria-hidden>
      {badges.map(({ icon: Icon, bg }, i) => (
        <span
          key={bg}
          style={{ background: bg }}
          className={cn(
            "flex items-center justify-center rounded-full ring-[1.5px] ring-(--li-card)",
            size === "sm" ? "size-3.5" : "size-4",
            i > 0 && "-ml-1",
          )}
        >
          <Icon className={size === "sm" ? "size-2 text-white" : "size-2.5 text-white"} fill="white" strokeWidth={1.5} />
        </span>
      ))}
    </span>
  );
}

export interface LinkedInPreviewProps {
  content: string;
  name: string;
  headline: string;
  avatarUrl?: string | null;
  images: EventImage[];
  /** "mobile" is the compact phone layout; "desktop" adds the comment box. */
  device?: "desktop" | "mobile";
  /** Drop the outer border and rounding (inside the phone frame the post runs edge to edge). */
  flush?: boolean;
  className?: string;
}

/** A LinkedIn feed post. Colours come from the --li-* variables, so it follows the preview's light or dark mode. */
export function LinkedInPreview({ content, name, headline, avatarUrl, images, device = "desktop", flush = false, className }: LinkedInPreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);
  const mobile = device === "mobile";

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
  const displayHeadline = headline.trim() || "Your headline";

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
        "w-full bg-(--li-card) text-(--li-text)",
        flush ? "border-b border-(--li-border)" : "overflow-hidden rounded-lg border border-(--li-border)",
        className,
      )}
    >
      <header className={cn("flex items-start gap-2", mobile ? "px-3 pt-3" : "px-4 pt-3")}>
        <FeedAvatar src={avatarUrl} className={mobile ? "size-10" : "size-12"} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className={cn("truncate font-semibold", mobile ? "text-[13px]" : "text-sm")}>
            {displayName} <span className="font-normal text-(--li-muted)">• You</span>
          </p>
          <p className={cn("line-clamp-1 text-(--li-muted)", mobile ? "text-[11px]" : "text-xs")}>{displayHeadline}</p>
          <p className={cn("mt-0.5 flex items-center gap-1 text-(--li-muted)", mobile ? "text-[11px]" : "text-xs")}>
            Now <span aria-hidden>•</span> <Earth className="size-3" aria-label="Public" />
          </p>
        </div>
        <Ellipsis className="size-5 shrink-0 text-(--li-muted)" aria-hidden />
      </header>

      <div className={cn("relative pt-2 pb-2", mobile ? "px-3" : "px-4")}>
        {content.trim() ? (
          <>
            <div
              ref={textRef}
              className={cn(
                "break-words whitespace-pre-wrap",
                mobile ? "text-[13px] leading-[18px]" : "text-sm leading-5",
                !expanded && (mobile ? "max-h-[54px] overflow-hidden" : "max-h-[60px] overflow-hidden"),
              )}
            >
              <RichText text={content} />
            </div>
            {!expanded && overflowing ? (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className={cn(
                  "absolute bottom-2 pl-6 text-(--li-muted) [background:linear-gradient(to_right,transparent,var(--li-card)_1.25rem)] hover:text-(--li-link) hover:underline",
                  mobile ? "right-3 text-[13px] leading-[18px]" : "right-4 text-sm leading-5",
                )}
              >
                …more
              </button>
            ) : null}
            {expanded ? (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className={cn("mt-1 text-(--li-muted) hover:text-(--li-link) hover:underline", mobile ? "text-[13px]" : "text-sm")}
              >
                show less
              </button>
            ) : null}
          </>
        ) : (
          <p className={cn("text-(--li-faint) italic", mobile ? "text-[13px]" : "text-sm")}>Your caption shows here.</p>
        )}
      </div>

      <ImageGrid images={images} />

      <div className={cn("flex items-center justify-between gap-3 text-(--li-muted)", mobile ? "px-3 py-2 text-[11px]" : "px-4 py-2 text-xs")} aria-hidden>
        <span className="flex items-center gap-1.5">
          <ReactionBadges size={mobile ? "sm" : "md"} /> 84
        </span>
        <span>74 comments · 4 reposts</span>
      </div>

      <div className={cn("border-t border-(--li-border)", mobile ? "mx-3" : "mx-4")} />
      <div className={cn("flex items-center justify-between", mobile ? "px-2 py-1" : "px-3 py-1")} aria-hidden>
        {actions.map(({ icon: Icon, label }) => (
          <span
            key={label}
            className={cn(
              "flex items-center rounded font-semibold text-(--li-muted)",
              mobile ? "gap-1 px-1.5 py-2.5 text-[11px]" : "gap-1.5 px-2 py-3 text-sm sm:px-3",
            )}
          >
            <Icon className={mobile ? "size-4" : "size-5"} strokeWidth={1.75} />
            <span className={mobile ? "" : "hidden min-[420px]:inline"}>{label}</span>
          </span>
        ))}
      </div>

      {mobile ? null : (
        <div className="flex items-center gap-2 px-4 pb-3" aria-hidden>
          <FeedAvatar src={avatarUrl} className="size-8" />
          <div className="flex h-10 min-w-0 flex-1 items-center gap-3 rounded-full border border-(--li-muted)/40 px-4 text-sm text-(--li-muted)">
            <span className="min-w-0 flex-1 truncate">Add a comment…</span>
            <Smile className="size-5 shrink-0" strokeWidth={1.75} />
            <span className="hidden shrink-0 text-xs font-bold min-[420px]:inline">GIF</span>
            <ImageIcon className="hidden size-5 shrink-0 min-[420px]:block" strokeWidth={1.75} />
          </div>
        </div>
      )}
    </article>
  );
}
