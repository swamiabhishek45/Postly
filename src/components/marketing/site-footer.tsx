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
 * stick-it-up artwork); the legal pop-up is removed; the reveal and sticker motion
 * now live in ./motion.tsx and respect reduced motion.
 */

import { useState } from "react";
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
import { LiveSticker, Reveal, RevealGroup } from "./motion";
import { Sticker } from "./sticker";

const SPRING = "var(--ease-pop)";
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
  return (
    <RevealGroup
      as="footer"
      rootMargin="250px 0px 100px 0px"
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
        <Reveal className="mb-8 flex flex-col justify-between text-center lg:text-left">
          <p className="text-3xl leading-[1.1] font-semibold tracking-[-0.035em] text-zinc-900 sm:text-4xl">
            Write it honestly.
            <br />
            <span className="text-zinc-400">
              Post it proudly
              <InlineSticker icon={ThumbsUp} color="#378fe9" />
            </span>
          </p>
          <p className="mt-5 text-[11px] leading-relaxed text-zinc-500">Apptics. Write about what you actually did.</p>
        </Reveal>

        <nav aria-label="Footer" className="grid grid-cols-3 gap-x-3 gap-y-10 text-center sm:gap-x-6 sm:text-left">
          {COLUMNS.map((col, ci) => (
            <Reveal key={col.title} delay={140 + ci * 80}>
              <h3 className="text-[11px] font-semibold tracking-[0.18em] text-zinc-500 uppercase">{col.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <FooterLinkItem link={link} />
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </nav>
      </div>

      {/* Full-bleed wordmark with stickers you can drag */}
      <Reveal delay={380} className="relative z-10 -mx-6 mt-14 sm:-mx-12 sm:mt-20">
        <div className="relative select-none" style={{ containerType: "inline-size" }}>
          <div
            aria-hidden
            className="overflow-hidden text-center leading-[0.8] font-bold tracking-[-0.055em] whitespace-nowrap text-white"
            style={{ fontSize: "24cqw", height: "16cqw", marginBottom: "-2cqw", textShadow: "0 0.02em 0 rgba(10,70,160,0.25)" }}
          >
            {WORDMARK}
          </div>

          {WORDMARK_STICKERS.map((s) => (
            <LiveSticker
              key={s.left}
              draggable
              icon={s.icon}
              color={s.color}
              rot={s.rot}
              delay={s.delay}
              size={`clamp(36px, ${s.size / 10.24}vw, ${s.size}px)`}
              className="absolute z-20"
              style={{ left: s.left, top: s.top }}
            />
          ))}
        </div>
      </Reveal>
    </RevealGroup>
  );
}

const WORDMARK_STICKERS = [
  { icon: ThumbsUp, color: "#378fe9", size: 84, left: "4%", top: "-6%", rot: -12, delay: 640 },
  { icon: Heart, color: "#df704d", size: 80, left: "27%", top: "46%", rot: 8, delay: 720 },
  { icon: PartyPopper, color: "#6dae4f", size: 70, left: "47%", top: "-10%", rot: -6, delay: 800 },
  { icon: Lightbulb, color: "#e5a823", size: 72, left: "67%", top: "30%", rot: 14, delay: 880 },
  { icon: Send, color: "#0a66c2", size: 84, left: "85%", top: "-4%", rot: -10, delay: 960 },
];
