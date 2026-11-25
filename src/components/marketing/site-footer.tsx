"use client";

/*
 * Adapted from the landing footer of Stick It Up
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
 * Changes: our own links, copy, colours and stickers (lucide icons instead of the
 * stick-it-up artwork); the legal pop-up is removed; reduced motion is respected.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CircleHelp,
  GalleryHorizontalEnd,
  Heart,
  Lightbulb,
  LogIn,
  PartyPopper,
  PenLine,
  Send,
  Sparkles,
  ThumbsUp,
  UserPlus,
  LayoutDashboard,
} from "lucide-react";
import { Sticker } from "./sticker";

const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const GRAIN = "radial-gradient(rgba(0,0,0,0.18) 0.6px, transparent 0.7px)";

/** The big word across the bottom of the footer. */
const WORDMARK = "linkedin";

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number }>;

interface FooterLink {
  label: string;
  href: string;
  icon: Icon;
  color: string;
  rot: number;
}

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Examples", href: "#showcase", icon: Sparkles, color: "#7c3aed", rot: 12 },
      { label: "Features", href: "#features", icon: ThumbsUp, color: "#378fe9", rot: -8 },
      { label: "Carousels", href: "#carousels", icon: GalleryHorizontalEnd, color: "#df704d", rot: 6 },
      { label: "Scheduling", href: "#features", icon: CalendarClock, color: "#e5a823", rot: -10 },
    ],
  },
  {
    title: "Start",
    links: [
      { label: "Write a post", href: "/sign-up", icon: PenLine, color: "#0a66c2", rot: -10 },
      { label: "Get started", href: "/sign-up", icon: UserPlus, color: "#6dae4f", rot: 8 },
      { label: "Sign in", href: "/sign-in", icon: LogIn, color: "#378fe9", rot: 6 },
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, color: "#7c3aed", rot: -8 },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "FAQ", href: "#faq", icon: CircleHelp, color: "#e5a823", rot: 8 },
      { label: "How posting works", href: "#faq", icon: Send, color: "#0a66c2", rot: -6 },
    ],
  },
];

function usePrefersReducedMotion() {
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

function useInView({ threshold = 0.05, rootMargin = "250px 0px 100px 0px" } = {}) {
  const ref = useRef<HTMLElement>(null);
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
      { threshold, rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, rootMargin]);

  return [ref, inView] as const;
}

/** Fades and un-blurs its children into place the first time the footer scrolls into view. */
function MotionBlur({ inView, delay = 0, children, className = "" }: { inView: boolean; delay?: number; children: ReactNode; className?: string }) {
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setSettled(true), delay + 850);
    return () => clearTimeout(t);
  }, [inView, delay]);

  return (
    <div
      className={className}
      style={{
        opacity: inView ? 1 : 0,
        transform: inView ? "translate3d(0, 0, 0)" : "translate3d(0, 24px, 0)",
        filter: settled ? "none" : inView ? "blur(0px)" : "blur(8px)",
        transition: settled
          ? "none"
          : `opacity 650ms ${EASE_OUT} ${delay}ms, transform 750ms ${EASE_OUT} ${delay}ms, filter 650ms ${EASE_OUT} ${delay}ms`,
        willChange: settled ? "auto" : "opacity, transform",
      }}
    >
      {children}
    </div>
  );
}

/** A small sticker in the tagline; click it to spin it. */
function InlineSticker({ icon, color }: { icon: Icon; color: string }) {
  const [turns, setTurns] = useState(0);
  const [hover, setHover] = useState(false);

  return (
    <span
      aria-hidden
      onClick={() => setTurns((t) => t + 1)}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      className="mx-1.5 inline-flex size-[0.8em] -translate-y-[0.04em] cursor-pointer items-center justify-center align-middle select-none"
      style={{
        rotate: `${turns * 360 + (hover ? 14 : -6)}deg`,
        scale: hover ? 1.12 : 1,
        transition: `rotate 650ms ${SPRING}, scale 300ms ${SPRING}`,
      }}
    >
      <Sticker icon={icon} color={color} size="fill" className="rounded-[28%] border-2" />
    </span>
  );
}

/** A sticker sitting on the wordmark that can be dragged around. */
function DraggableSticker({
  icon,
  color,
  size,
  left,
  top,
  rot = 0,
  inView,
  delay = 0,
}: {
  icon: Icon;
  color: string;
  size: number;
  left: string;
  top: string;
  rot?: number;
  inView: boolean;
  delay?: number;
}) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [hover, setHover] = useState(false);
  const [drag, setDrag] = useState(false);
  const start = useRef({ px: 0, py: 0, x: 0, y: 0 });

  return (
    // Layer 1: placement and the entrance pop.
    <div
      aria-hidden
      className="absolute"
      style={{
        left,
        top,
        width: `clamp(36px, ${size / 10.24}vw, ${size}px)`,
        aspectRatio: "1",
        zIndex: drag ? 30 : 20,
        opacity: inView ? 1 : 0,
        transform: inView ? "scale(1) rotate(0deg)" : "scale(0) rotate(-20deg)",
        transition: `transform 650ms ${SPRING} ${delay}ms, opacity 300ms ease-out ${delay}ms`,
      }}
    >
      {/* Layer 2: drag, hover and tilt. */}
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
          setDrag(true);
        }}
        onPointerMove={(e) => {
          if (!drag) return;
          setPos({ x: start.current.x + e.clientX - start.current.px, y: start.current.y + e.clientY - start.current.py });
        }}
        onPointerUp={() => setDrag(false)}
        onPointerCancel={() => setDrag(false)}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        className="size-full touch-none select-none"
        style={{
          translate: `${pos.x}px ${pos.y}px`,
          rotate: `${rot + (drag ? -5 : hover ? 8 : 0)}deg`,
          scale: drag ? 1.14 : hover ? 1.08 : 1,
          cursor: drag ? "grabbing" : "grab",
          filter: drag ? "drop-shadow(0 14px 12px rgba(10,40,100,0.28))" : "none",
          transition: drag ? "scale 200ms ease-out" : `scale 450ms ${SPRING}, rotate 450ms ${SPRING}`,
        }}
      >
        <Sticker icon={icon} color={color} size="fill" />
      </div>
    </div>
  );
}

function FooterLinkItem({ link }: { link: FooterLink }) {
  const content = (
    <>
      <span>{link.label}</span>
      {/* The link's sticker pops in beside it on hover. */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-full ml-2 -translate-y-1/2 scale-0 opacity-0 transition-all duration-200 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
        style={{ transitionTimingFunction: SPRING }}
      >
        <Sticker icon={link.icon} color={link.color} rotate={link.rot} size="xs" />
      </span>
    </>
  );
  const className =
    "group relative inline-flex items-center rounded py-0.5 text-sm font-medium text-zinc-600 transition-colors duration-200 outline-none hover:text-zinc-900 focus-visible:text-zinc-900 focus-visible:ring-2 focus-visible:ring-[#0a66c2]/40";
  return link.href.startsWith("#") ? (
    <a href={link.href} className={className}>
      {content}
    </a>
  ) : (
    <Link href={link.href} className={className}>
      {content}
    </Link>
  );
}

export function SiteFooter() {
  const [ref, observed] = useInView();
  const reducedMotion = usePrefersReducedMotion();
  const inView = observed || reducedMotion;

  return (
    <footer
      ref={ref}
      className="relative z-10 overflow-hidden px-6 pt-14 sm:px-12 sm:pt-16"
      style={{ background: "linear-gradient(180deg, #ffffff 0%, #e7f0fb 26%, #8ab8ec 62%, #3f8de0 100%)" }}
    >
      {/* Paper grain */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent_10%,black)]"
        style={{ backgroundImage: GRAIN, backgroundSize: "3px 3px", opacity: 0.06 }}
      />

      {/* Tagline and links */}
      <div className="relative z-10 mx-auto grid max-w-5xl gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-14">
        <MotionBlur inView={inView} className="mb-8 flex flex-col justify-between text-center lg:text-left">
          <p className="text-3xl leading-[1.1] font-normal tracking-tight text-zinc-900 sm:text-4xl">
            Write it honestly.
            <br />
            Post it proudly
            <InlineSticker icon={ThumbsUp} color="#378fe9" />
          </p>
          <p className="mt-5 text-[11px] leading-relaxed text-zinc-500">Content Studio. Write about what you actually did.</p>
        </MotionBlur>

        <nav aria-label="Footer" className="grid grid-cols-3 gap-x-3 gap-y-10 text-center sm:gap-x-6 sm:text-left">
          {COLUMNS.map((col, ci) => (
            <MotionBlur key={col.title} inView={inView} delay={140 + ci * 80}>
              <h3 className="text-[11px] font-semibold tracking-[0.18em] text-zinc-500 uppercase">{col.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <FooterLinkItem link={link} />
                  </li>
                ))}
              </ul>
            </MotionBlur>
          ))}
        </nav>
      </div>

      {/* Full-bleed wordmark with stickers you can drag */}
      <MotionBlur inView={inView} delay={380} className="relative z-10 -mx-6 mt-14 sm:-mx-12 sm:mt-20">
        <div className="relative select-none" style={{ containerType: "inline-size" }}>
          <div
            aria-hidden
            className="overflow-hidden text-center leading-[0.8] font-bold tracking-[-0.055em] whitespace-nowrap text-white"
            style={{ fontSize: "24cqw", height: "16cqw", marginBottom: "-2cqw", textShadow: "0 0.02em 0 rgba(10,70,160,0.25)" }}
          >
            {WORDMARK}
          </div>

          <DraggableSticker inView={inView} delay={640} icon={ThumbsUp} color="#378fe9" size={84} left="4%" top="-6%" rot={-12} />
          <DraggableSticker inView={inView} delay={720} icon={Heart} color="#df704d" size={80} left="27%" top="46%" rot={8} />
          <DraggableSticker inView={inView} delay={800} icon={PartyPopper} color="#6dae4f" size={70} left="47%" top="-10%" rot={-6} />
          <DraggableSticker inView={inView} delay={880} icon={Lightbulb} color="#e5a823" size={72} left="67%" top="30%" rot={14} />
          <DraggableSticker inView={inView} delay={960} icon={Send} color="#0a66c2" size={84} left="85%" top="-4%" rot={-10} />
        </div>
      </MotionBlur>
    </footer>
  );
}
