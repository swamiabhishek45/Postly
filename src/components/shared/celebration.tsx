"use client";

import { useEffect, useState } from "react";
import { Heart, Lightbulb, PartyPopper, ThumbsUp } from "lucide-react";
import { Sticker } from "@/components/marketing/sticker";

const EVENT = "apptics:celebrate";

/** Burst LinkedIn reaction stickers across the screen: for a post going live. */
export function celebrate() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

const STICKERS = [
  { icon: ThumbsUp, color: "#378fe9" },
  { icon: Heart, color: "#df704d" },
  { icon: PartyPopper, color: "#6dae4f" },
  { icon: Lightbulb, color: "#f5bb5c" },
];

interface Piece {
  id: number;
  icon: (typeof STICKERS)[number]["icon"];
  color: string;
  x: number;
  rise: number;
  drift: number;
  rotate: number;
  delay: number;
  size: "sm" | "md";
}

/** Mounted once in the app shell; listens for celebrate(). */
export function Celebration() {
  const [pieces, setPieces] = useState<Piece[]>([]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fire = () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const count = reduced ? 1 : 14;
      setPieces(
        Array.from({ length: count }, (_, i) => {
          const s = STICKERS[i % STICKERS.length]!;
          return {
            id: Date.now() + i,
            icon: s.icon,
            color: s.color,
            x: reduced ? 50 : 8 + Math.random() * 84,
            rise: 45 + Math.random() * 40,
            drift: (Math.random() - 0.5) * 120,
            rotate: (Math.random() - 0.5) * 70,
            delay: reduced ? 0 : Math.random() * 180,
            size: Math.random() > 0.6 ? "md" : "sm",
          };
        }),
      );
      clearTimeout(timer);
      timer = setTimeout(() => setPieces([]), 1900);
    };
    window.addEventListener(EVENT, fire);
    return () => {
      window.removeEventListener(EVENT, fire);
      clearTimeout(timer);
    };
  }, []);

  if (!pieces.length) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[100] overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="celebrate-piece absolute bottom-0"
          style={
            {
              left: `${p.x}%`,
              "--rise": `-${p.rise}vh`,
              "--drift": `${p.drift}px`,
              "--spin": `${p.rotate}deg`,
              animationDelay: `${p.delay}ms`,
            } as React.CSSProperties
          }
        >
          <Sticker icon={p.icon} color={p.color} size={p.size} />
        </span>
      ))}
    </div>
  );
}
