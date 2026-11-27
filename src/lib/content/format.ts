/*
 * Text formatting for LinkedIn posts. LinkedIn has no rich text, so bold and
 * italic are Unicode "mathematical sans-serif" letters, and lists are plain
 * line prefixes. Plain module: no React.
 */

type Style = "plain" | "bold" | "italic";

// Code point where A, a and 0 start in each style. Italic has no digits.
const STARTS: Record<Exclude<Style, "plain">, { upper: number; lower: number; digit: number | null }> = {
  bold: { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec },
  italic: { upper: 0x1d608, lower: 0x1d622, digit: null },
};

/** The plain character and style of one character (letters and digits only; anything else is plain). */
function decode(char: string): { base: string; style: Style } {
  const cp = char.codePointAt(0)!;
  for (const style of ["bold", "italic"] as const) {
    const s = STARTS[style];
    if (cp >= s.upper && cp < s.upper + 26) return { base: String.fromCharCode(65 + cp - s.upper), style };
    if (cp >= s.lower && cp < s.lower + 26) return { base: String.fromCharCode(97 + cp - s.lower), style };
    if (s.digit !== null && cp >= s.digit && cp < s.digit + 10) return { base: String.fromCharCode(48 + cp - s.digit), style };
  }
  return { base: char, style: "plain" };
}

function encode(base: string, style: Style): string {
  if (style === "plain") return base;
  const s = STARTS[style];
  const c = base.charCodeAt(0);
  if (c >= 65 && c <= 90) return String.fromCodePoint(s.upper + c - 65);
  if (c >= 97 && c <= 122) return String.fromCodePoint(s.lower + c - 97);
  if (c >= 48 && c <= 57 && s.digit !== null) return String.fromCodePoint(s.digit + c - 48);
  return base;
}

/** Bold or italicise text; if every letter in it already has that style, make it plain again. */
export function toggleTextStyle(text: string, style: "bold" | "italic"): string {
  const chars = Array.from(text).map(decode);
  const letters = chars.filter((c) => /[A-Za-z0-9]/.test(c.base));
  const already = letters.length > 0 && letters.every((c) => c.style === style);
  return chars.map((c) => encode(c.base, already ? "plain" : style)).join("");
}

export type LinePrefix = "bullet" | "number" | "arrow";

const PREFIX_RE: Record<LinePrefix, RegExp> = {
  bullet: /^• /,
  number: /^\d+\. /,
  arrow: /^→ /,
};

/** Add a prefix to every non-empty line, or remove it if every non-empty line already has it. */
export function toggleLinePrefix(text: string, prefix: LinePrefix): string {
  const lines = text.split("\n");
  const filled = lines.filter((l) => l.trim());
  const already = filled.length > 0 && filled.every((l) => PREFIX_RE[prefix].test(l));
  // Swap any other list prefix rather than stacking two.
  const strip = (l: string) => l.replace(PREFIX_RE.bullet, "").replace(PREFIX_RE.number, "").replace(PREFIX_RE.arrow, "");
  let n = 0;
  return lines
    .map((line) => {
      if (!line.trim()) return line;
      if (already) return line.replace(PREFIX_RE[prefix], "");
      const body = strip(line);
      if (prefix === "bullet") return `• ${body}`;
      if (prefix === "arrow") return `→ ${body}`;
      return `${++n}. ${body}`;
    })
    .join("\n");
}

/** String index just after the first `count` graphemes, or null if the text is not longer than that. */
export function graphemeIndex(text: string, count: number): number | null {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    let seen = 0;
    for (const { index } of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)) {
      if (seen === count) return index;
      seen++;
    }
    return null;
  }
  const chars = Array.from(text);
  return chars.length > count ? chars.slice(0, count).join("").length : null;
}
