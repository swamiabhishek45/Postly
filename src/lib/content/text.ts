/**
 * Pure text helpers shared by the AI pipeline, editor and LinkedIn publishing.
 * No server or browser dependencies: safe to import anywhere and easy to test.
 */

import { graphemeIndex } from "@/lib/content/format";

export const LINKEDIN_POST_LIMIT = 3000;
/** LinkedIn collapses posts after roughly this many characters with "…see more". */
export const LINKEDIN_FOLD_CHARS = 210;
/** …or after this many lines, whichever comes first. */
export const LINKEDIN_FOLD_LINES = 3;

/**
 * Where "…more" cuts the post: a string index, or null when the whole post shows.
 * The editor's fold line and the feed preview both use this, so they always agree.
 */
export function foldIndex(text: string): number | null {
  let cut = graphemeIndex(text, LINKEDIN_FOLD_CHARS);
  // Never split a word: step back to the last space on the same line.
  if (cut !== null && /\S/.test(text[cut] ?? "")) {
    const space = text.slice(0, cut).search(/[ \t]\S*$/);
    if (space > text.lastIndexOf("\n", cut - 1)) cut = space;
  }
  let lineEnd = -1;
  for (let i = 0; i < LINKEDIN_FOLD_LINES; i++) {
    lineEnd = text.indexOf("\n", lineEnd + 1);
    if (lineEnd === -1) break;
  }
  if (lineEnd !== -1) cut = cut === null ? lineEnd : Math.min(cut, lineEnd);
  // Only whitespace after the cut: nothing is hidden.
  if (cut === null || !text.slice(cut).trim()) return null;
  return cut;
}

const EMOJI_RE =
  /(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*|[\u{1F1E6}-\u{1F1FF}]{2})️?/gu;

/** Count characters the way people perceive them (emoji and Devanagari clusters count once). */
export function countCharacters(text: string): number {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text)).length;
  }
  return Array.from(text).length;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function countEmojis(text: string): number {
  return text.match(EMOJI_RE)?.length ?? 0;
}

/** Replace em dashes (and spaced en dashes used as em dashes) with commas. */
export function removeEmDashes(text: string): string {
  return text
    .replace(/^[ \t]*[—–][ \t]*/gm, "")
    .replace(/[ \t]*—[ \t]*/g, ", ")
    .replace(/[ \t]+–[ \t]+/g, ", ")
    .replace(/,\s*([,.!?;:])/g, "$1");
}

export function stripEmojis(text: string): string {
  return text
    .replace(EMOJI_RE, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[ \t]+|[ \t]+$/gm, "");
}

export function tidyWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Normalise hashtags to bare words: no '#', no spaces or punctuation, deduped, max `limit`. */
export function normalizeHashtags(tags: string[], limit = 5): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const cleaned = raw
      .replace(/^#+/, "")
      .split(/[\s_-]+/)
      .map((part, i) => (i === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)))
      .join("")
      .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
    if (!cleaned || /^\d+$/.test(cleaned)) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= limit) break;
  }
  return result;
}

const HASHTAG_LINE_RE = /^(?:\s*#[\p{L}\p{M}\p{N}_]+)+\s*$/u;

/**
 * Split trailing hashtag-only lines off a post body. Models sometimes add them
 * to the body even when asked not to.
 */
export function splitTrailingHashtags(text: string): { body: string; hashtags: string[] } {
  const lines = tidyWhitespace(text).split("\n");
  const hashtags: string[] = [];
  while (lines.length > 0 && HASHTAG_LINE_RE.test(lines[lines.length - 1]!)) {
    const line = lines.pop()!;
    hashtags.unshift(...(line.match(/#[\p{L}\p{M}\p{N}_]+/gu) ?? []));
  }
  return { body: tidyWhitespace(lines.join("\n")), hashtags };
}

export function composePost(body: string, hashtags: string[]): string {
  const tags = hashtags.map((t) => `#${t}`).join(" ");
  return tags ? `${tidyWhitespace(body)}\n\n${tags}` : tidyWhitespace(body);
}

/** Toggle a hashtag in a post: removes every occurrence, or appends it to the trailing hashtag line. */
export function toggleHashtag(text: string, tag: string): string {
  if (hasHashtag(text, tag)) {
    // Remove the tag together with the spaces that follow it, so no gaps are left behind.
    const re = new RegExp(`(?<=^|\\s)#${escapeRegExp(tag)}(?![\\p{L}\\p{M}\\p{N}_])[ \\t]*`, "gimu");
    return tidyWhitespace(text.replace(re, ""));
  }
  const { body, hashtags } = splitTrailingHashtags(text);
  return composePost(body, [...hashtags.map((h) => h.replace(/^#/, "")), tag]);
}

export function hasHashtag(text: string, tag: string): boolean {
  return new RegExp(`(^|\\s)#${escapeRegExp(tag)}(?![\\p{L}\\p{M}\\p{N}_])`, "iu").test(text);
}

export function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Clean model output according to the user's preferences. */
export function sanitizeGeneratedPost(
  text: string,
  options: { emojis: boolean },
): string {
  let result = removeEmDashes(text);
  if (!options.emojis) result = stripEmojis(result);
  return tidyWhitespace(result);
}
