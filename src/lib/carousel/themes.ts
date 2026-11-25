import type { ThemeKey } from "./types";

export interface CarouselTheme {
  key: ThemeKey;
  name: string;
  /** CSS background (colour or gradient). */
  background: string;
  text: string;
  muted: string;
  accent: string;
  /** Text on top of the accent colour. */
  onAccent: string;
  /** Cards and list rows. */
  surface: string;
  headingFont: "sans" | "serif" | "mono";
  decoration: "none" | "grid" | "dots" | "bar" | "corner";
  dark: boolean;
}

export const THEMES: Record<ThemeKey, CarouselTheme> = {
  studio: {
    key: "studio",
    name: "Studio",
    background: "#ffffff",
    text: "#0f172a",
    muted: "#475569",
    accent: "#2563eb",
    onAccent: "#ffffff",
    surface: "#f1f5f9",
    headingFont: "sans",
    decoration: "bar",
    dark: false,
  },
  paper: {
    key: "paper",
    name: "Paper",
    background: "#f6f1e7",
    text: "#1f1b16",
    muted: "#6b5f50",
    accent: "#c2410c",
    onAccent: "#fff7ed",
    surface: "#ece4d4",
    headingFont: "serif",
    decoration: "bar",
    dark: false,
  },
  ink: {
    key: "ink",
    name: "Ink",
    background: "#111214",
    text: "#f4f4f5",
    muted: "#a1a1aa",
    accent: "#a3e635",
    onAccent: "#111214",
    surface: "#1d1f23",
    headingFont: "sans",
    decoration: "grid",
    dark: true,
  },
  harbor: {
    key: "harbor",
    name: "Harbor",
    background: "linear-gradient(160deg, #0f2a44 0%, #12385c 100%)",
    text: "#f1f5f9",
    muted: "#a9bdd3",
    accent: "#38bdf8",
    onAccent: "#082f49",
    surface: "rgba(255,255,255,0.08)",
    headingFont: "sans",
    decoration: "dots",
    dark: true,
  },
  meadow: {
    key: "meadow",
    name: "Meadow",
    background: "#eef4ec",
    text: "#14301f",
    muted: "#4d6b57",
    accent: "#2f7d4f",
    onAccent: "#f0fdf4",
    surface: "#dde9d9",
    headingFont: "serif",
    decoration: "corner",
    dark: false,
  },
  sunset: {
    key: "sunset",
    name: "Sunset",
    background: "linear-gradient(165deg, #ffe7d6 0%, #ffd3e2 100%)",
    text: "#3a1a2a",
    muted: "#7a4a5c",
    accent: "#d9366b",
    onAccent: "#fff1f5",
    surface: "rgba(255,255,255,0.55)",
    headingFont: "sans",
    decoration: "corner",
    dark: false,
  },
  graphite: {
    key: "graphite",
    name: "Graphite",
    background: "#27272a",
    text: "#fafafa",
    muted: "#a1a1aa",
    accent: "#fbbf24",
    onAccent: "#27272a",
    surface: "#323236",
    headingFont: "mono",
    decoration: "grid",
    dark: true,
  },
  lilac: {
    key: "lilac",
    name: "Lilac",
    background: "#f3eeff",
    text: "#2a1b4a",
    muted: "#62558a",
    accent: "#7c3aed",
    onAccent: "#f5f3ff",
    surface: "#e6dcff",
    headingFont: "sans",
    decoration: "dots",
    dark: false,
  },
};

export const FONT_STACKS: Record<CarouselTheme["headingFont"], string> = {
  sans: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
  serif: "Georgia, 'Times New Roman', ui-serif, serif",
  mono: "var(--font-geist-mono), ui-monospace, monospace",
};
