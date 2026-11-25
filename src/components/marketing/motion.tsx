"use client";

/*
 * Scroll reveals and live stickers for the landing page. The motion language is
 * adapted from the landing footer of Stick It Up
 * (https://github.com/Sam721166/stick-it-up/blob/main/components/landing/footer.tsx).
 *
 * MIT License
 *
 * Copyright (c) 2026 Samiran De (https://github.com/Sam721166)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * Changes: a shared group trigger (RevealGroup) instead of one observer per
 * section, stickers pop from 60% scale rather than 0, hover tilt only for a
 * real mouse, and reduced motion collapses everything to a plain fade.
 */

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { GalleryHorizontalEnd, Heart, Lightbulb, PartyPopper, Send, ThumbsUp } from "lucide-react";
import { Sticker } from "./sticker";
import { splitWords, wordDelays } from "./word-delays";

const EASE_OUT = "var(--ease-out)";
const EASE_POP = "var(--ease-pop)";

/** False on the server and the first client render, so hydration always matches. */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    queueMicrotask(update);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** True once the element has scrolled into view; it never goes back to false. */
function useInViewOnce<T extends Element>(rootMargin: string) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      queueMicrotask(() => setInView(true));
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.05, rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return [ref, inView] as const;
}

const GroupContext = createContext<{ inView: boolean; reduced: boolean }>({ inView: true, reduced: false });

/**
 * One trigger for a group: everything inside it plays once, the first time the
 * group scrolls into view, each piece with its own delay.
 */
export function RevealGroup({
  as: Tag = "div",
  rootMargin = "0px 0px -12% 0px",
  children,
  ...props
}: { as?: ElementType; rootMargin?: string; children: ReactNode } & React.HTMLAttributes<HTMLElement>) {
  const [ref, observed] = useInViewOnce<HTMLElement>(rootMargin);
  const reduced = usePrefersReducedMotion();
  return (
    <Tag ref={ref} {...props}>
      <GroupContext.Provider value={{ inView: observed, reduced }}>{children}</GroupContext.Provider>
    </Tag>
  );
}

export function useRevealGroup() {
  return useContext(GroupContext);
}

/**
 * Fades up out of a blur when its group comes into view. Lead elements rise
 * further than support; decoration uses rise={0} and blur={0} (fade only).
 */
export function Reveal({
  as: Tag = "div",
  delay = 0,
  rise = 24,
  blur = 8,
  className,
  style,
  children,
  ...props
}: {
  as?: ElementType;
  delay?: number;
  rise?: number;
  blur?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
} & React.HTMLAttributes<HTMLElement>) {
  const { inView, reduced } = useRevealGroup();
  const [settled, setSettled] = useState(false);
  const wait = reduced ? 0 : delay;

  // Once it has landed, drop the transition and transform entirely (no lingering layers).
  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setSettled(true), wait + 800);
    return () => clearTimeout(t);
  }, [inView, wait]);

  const motionStyle: CSSProperties = settled
    ? {}
    : reduced
      ? { opacity: inView ? 1 : 0, transition: `opacity 300ms ${EASE_OUT}` }
      : {
          opacity: inView ? 1 : 0,
          transform: inView ? "none" : `translate3d(0, ${rise}px, 0)`,
          filter: blur ? (inView ? "blur(0px)" : `blur(${blur}px)`) : undefined,
          transition: `opacity 650ms ${EASE_OUT} ${wait}ms, transform 750ms ${EASE_OUT} ${wait}ms${blur ? `, filter 650ms ${EASE_OUT} ${wait}ms` : ""}`,
          willChange: "opacity, transform",
        };

  return (
    <Tag data-reveal="" className={className} style={{ ...style, ...motionStyle }} {...props}>
      {children}
    </Tag>
  );
}

/**
 * A heading whose words rise out of a blur one after another when its group
 * comes into view. Screen readers get the sentence once, not word by word.
 */
export function RevealWords({
  text,
  as: Tag = "span",
  delay = 0,
  spread = 300,
  className,
}: {
  text: string;
  as?: ElementType;
  delay?: number;
  /** Time from the first word starting to the last word starting, in ms. */
  spread?: number;
  className?: string;
}) {
  const { inView, reduced } = useRevealGroup();
  const words = splitWords(text);
  const delays = wordDelays(words.length, spread, delay);
  const lastDelay = delays[delays.length - 1]!;
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setSettled(true), (reduced ? 0 : lastDelay) + 800);
    return () => clearTimeout(t);
  }, [inView, reduced, lastDelay]);

  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, i) => {
          const wait = reduced ? 0 : delays[i]!;
          const style: CSSProperties = settled
            ? {}
            : reduced
              ? { opacity: inView ? 1 : 0, transition: `opacity 300ms ${EASE_OUT}` }
              : {
                  opacity: inView ? 1 : 0,
                  transform: inView ? "none" : "translate3d(0, 0.3em, 0)",
                  filter: inView ? "blur(0px)" : "blur(6px)",
                  transition: `opacity 600ms ${EASE_OUT} ${wait}ms, transform 700ms ${EASE_OUT} ${wait}ms, filter 600ms ${EASE_OUT} ${wait}ms`,
                };
          return (
            <span key={i}>
              <span data-reveal="" className="inline-block" style={style}>
                {word}
              </span>
              {i < words.length - 1 ? " " : null}
            </span>
          );
        })}
      </span>
    </Tag>
  );
}

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number }>;

/**
 * Stickers by name. Server components can't pass icon components (functions)
 * to this client component, so they pass one of these names instead.
 */
const STICKER_ICONS = {
  like: ThumbsUp,
  love: Heart,
  celebrate: PartyPopper,
  insightful: Lightbulb,
  send: Send,
  carousel: GalleryHorizontalEnd,
} satisfies Record<string, Icon>;
export type StickerIconName = keyof typeof STICKER_ICONS;

/**
 * A sticker that pops in with its group, tilts under a mouse, spins when
 * clicked, and (optionally) can be dragged around.
 */
export function LiveSticker({
  icon,
  color,
  size,
  rot = 0,
  delay = 0,
  draggable = false,
  className,
  style,
}: {
  /** A sticker name (from a server component) or an icon component (from a client one). */
  icon: StickerIconName | Icon;
  color: string;
  /** Any CSS length, e.g. "56px" or "clamp(36px, 8vw, 84px)". */
  size: string;
  rot?: number;
  delay?: number;
  draggable?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const { inView, reduced } = useRevealGroup();
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [hover, setHover] = useState(false);
  const [drag, setDrag] = useState(false);
  const [turns, setTurns] = useState(0);
  const start = useRef({ px: 0, py: 0, x: 0, y: 0, moved: false });
  const wait = reduced ? 0 : delay;

  return (
    // Layer 1: placement and the entrance pop.
    <div
      aria-hidden
      className={className}
      style={{
        ...style,
        width: size,
        aspectRatio: "1",
        zIndex: drag ? 30 : undefined,
        opacity: inView ? 1 : 0,
        transform: reduced || inView ? "none" : "scale(0.6) rotate(-20deg)",
        transition: reduced
          ? `opacity 300ms ${EASE_OUT}`
          : `transform 650ms ${EASE_POP} ${wait}ms, opacity 300ms ${EASE_OUT} ${wait}ms`,
      }}
    >
      {/* Layer 2: hover tilt, click spin and drag. */}
      <div
        onPointerDown={(e) => {
          if (!draggable) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y, moved: false };
          setDrag(true);
        }}
        onPointerMove={(e) => {
          if (!drag) return;
          const dx = e.clientX - start.current.px;
          const dy = e.clientY - start.current.py;
          if (Math.abs(dx) + Math.abs(dy) > 3) start.current.moved = true;
          setPos({ x: start.current.x + dx, y: start.current.y + dy });
        }}
        onPointerUp={() => setDrag(false)}
        onPointerCancel={() => setDrag(false)}
        // Touch fires pointerenter on tap, so only a real mouse tilts it.
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={() => setHover(false)}
        onClick={() => {
          // A drag that ends over the sticker isn't a click.
          if (start.current.moved) {
            start.current.moved = false;
            return;
          }
          if (!reduced) setTurns((t) => t + 1);
        }}
        data-no-drop=""
        className="size-full touch-none select-none"
        style={{
          translate: `${pos.x}px ${pos.y}px`,
          rotate: `${turns * 360 + rot + (drag ? -5 : hover ? 8 : 0)}deg`,
          scale: drag ? 1.14 : hover ? 1.08 : 1,
          cursor: draggable ? (drag ? "grabbing" : "grab") : "pointer",
          filter: drag ? "drop-shadow(0 14px 12px rgba(10,40,100,0.28))" : "none",
          transition: drag ? `scale 200ms ${EASE_OUT}` : `scale 450ms ${EASE_POP}, rotate 650ms ${EASE_POP}`,
        }}
      >
        <Sticker icon={typeof icon === "string" ? STICKER_ICONS[icon] : icon} color={color} size="fill" />
      </div>
    </div>
  );
}
