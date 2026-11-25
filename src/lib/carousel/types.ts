import { z } from "zod";

/** LinkedIn shows document posts best at 4:5 portrait. */
export const SLIDE_WIDTH = 1080;
export const SLIDE_HEIGHT = 1350;
export const MAX_SLIDES = 15;

export const SLIDE_LAYOUTS = ["cover", "point", "list", "quote", "stat", "outro"] as const;
export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

export const SLIDE_LAYOUT_LABELS: Record<SlideLayout, string> = {
  cover: "Cover",
  point: "Point",
  list: "List",
  quote: "Quote",
  stat: "Big number",
  outro: "Closing",
};

export const SLIDE_LAYOUT_HINTS: Record<SlideLayout, string> = {
  cover: "The hook. Short, specific, makes people swipe.",
  point: "One idea: a headline and a sentence or two.",
  list: "A headline and up to 5 short items.",
  quote: "Something someone said, or a line worth repeating.",
  stat: "A number from your experience and what it means.",
  outro: "Wrap up: a takeaway, thanks or what's next.",
};

export const THEME_KEYS = ["studio", "paper", "ink", "harbor", "meadow", "sunset", "graphite", "lilac"] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];

export const slideSchema = z.object({
  id: z.string().min(1).max(64),
  layout: z.enum(SLIDE_LAYOUTS),
  eyebrow: z.string().max(80),
  title: z.string().max(240),
  body: z.string().max(600),
  items: z.array(z.string().max(160)).max(6),
});

export const carouselSchema = z.object({
  slides: z.array(slideSchema).min(1).max(MAX_SLIDES),
  design: z.object({
    theme: z.enum(THEME_KEYS),
    showSignature: z.boolean(),
    showNumbers: z.boolean(),
    name: z.string().max(80),
    handle: z.string().max(80),
  }),
});

export type CarouselSlide = z.infer<typeof slideSchema>;
export type Carousel = z.infer<typeof carouselSchema>;
export type CarouselDesign = Carousel["design"];

export function newSlideId() {
  return Math.random().toString(36).slice(2, 10);
}

export function blankSlide(layout: SlideLayout = "point"): CarouselSlide {
  return { id: newSlideId(), layout, eyebrow: "", title: "", body: "", items: layout === "list" ? ["", ""] : [] };
}
