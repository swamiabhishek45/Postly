import { countCharacters, countEmojis, escapeRegExp, LINKEDIN_POST_LIMIT } from "./text";

export interface QualityIssue {
  id: string;
  severity: "error" | "warning";
  message: string;
}

/** Openers that make posts read as generic AI output. */
export const CLICHE_OPENERS = [
  "i'm thrilled to announce",
  "i am thrilled to announce",
  "i'm excited to announce",
  "i'm excited to share",
  "i am excited to share",
  "i'm humbled",
  "in today's fast-paced world",
  "in today's digital age",
  "in the ever-evolving",
  "buckle up",
  "let that sink in",
];

export const HOOK_FOLD_CHARS = 140;

export function checkPostQuality(text: string, avoidPhrases: string[] = []): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const length = countCharacters(text);
  const lower = text.toLowerCase();

  if (length === 0) return issues;

  if (length > LINKEDIN_POST_LIMIT) {
    issues.push({
      id: "too-long",
      severity: "error",
      message: `${length - LINKEDIN_POST_LIMIT} characters over LinkedIn's ${LINKEDIN_POST_LIMIT} limit.`,
    });
  }

  if (text.includes("—")) {
    issues.push({ id: "em-dash", severity: "warning", message: "Contains an em dash." });
  }

  const opening = lower.trimStart().slice(0, 80);
  const cliche = CLICHE_OPENERS.find((c) => opening.startsWith(c));
  if (cliche) {
    issues.push({
      id: "cliche-opener",
      severity: "warning",
      message: `Opens with a common phrase ("${cliche}"). Try "Improve the opening hook".`,
    });
  }

  for (const phrase of avoidPhrases) {
    const trimmed = phrase.trim();
    if (!trimmed) continue;
    if (new RegExp(`(^|[^\\p{L}\\p{M}])${escapeRegExp(trimmed.toLowerCase())}($|[^\\p{L}\\p{M}])`, "u").test(lower)) {
      issues.push({
        id: `avoid-${trimmed}`,
        severity: "warning",
        message: `Uses "${trimmed}", which is on your avoid list.`,
      });
    }
  }

  // LinkedIn shows roughly the first 140 characters (about 2 lines on a phone) before "…more".
  const hook = text.trimStart().split("\n")[0] ?? "";
  if (countCharacters(hook) > HOOK_FOLD_CHARS) {
    issues.push({
      id: "long-hook",
      severity: "warning",
      message: `The opening line is ${countCharacters(hook)} characters; phones cut off around ${HOOK_FOLD_CHARS}. Put the hook in a short first line.`,
    });
  }

  const emojis = countEmojis(text);
  if (emojis > 6) {
    issues.push({ id: "emoji-heavy", severity: "warning", message: `${emojis} emojis. Consider using fewer.` });
  }

  const hashtags = text.match(/#[\p{L}\p{M}\p{N}_]+/gu)?.length ?? 0;
  if (hashtags > 6) {
    issues.push({ id: "hashtag-heavy", severity: "warning", message: `${hashtags} hashtags. 3 to 5 usually works best.` });
  }

  return issues;
}

/** Words and phrases that read as machine-written wherever they appear, not just as openers. */
export const AI_TELLS = [
  "game-changer",
  "game changer",
  "synergy",
  "deep dive",
  "a testament to",
  "delve",
  "unlock",
  "leverage",
  "thrilled",
  "humbled",
  "fast-paced world",
  "ever-evolving",
  "let that sink in",
  "buckle up",
];

export interface TellRange {
  start: number;
  end: number;
  reason: string;
}

/**
 * Where the text gives itself away: em dashes, stock AI phrases, cliché openers and
 * the user's own avoid list, as non-overlapping [start, end) ranges in reading order.
 */
export function findTells(text: string, avoidPhrases: string[] = []): TellRange[] {
  const ranges: TellRange[] = [];
  const lower = text.toLowerCase();

  for (let i = text.indexOf("—"); i !== -1; i = text.indexOf("—", i + 1)) {
    ranges.push({ start: i, end: i + 1, reason: "Em dash" });
  }

  const opening = lower.length - lower.trimStart().length;
  const cliche = CLICHE_OPENERS.find((c) => lower.startsWith(c, opening));
  if (cliche) ranges.push({ start: opening, end: opening + cliche.length, reason: "Common AI opener" });

  const phrases: [string, string][] = [
    ...avoidPhrases.map((p) => p.trim()).filter(Boolean).map((p): [string, string] => [p, "On your avoid list"]),
    ...AI_TELLS.map((p): [string, string] => [p, "Sounds like AI"]),
  ];
  for (const [phrase, reason] of phrases) {
    const re = new RegExp(`(^|[^\\p{L}\\p{M}])(${escapeRegExp(phrase.toLowerCase())})(?=$|[^\\p{L}\\p{M}])`, "gu");
    for (const match of lower.matchAll(re)) {
      const start = match.index + match[1]!.length;
      ranges.push({ start, end: start + match[2]!.length, reason });
    }
  }

  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: TellRange[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start < last.end) continue;
    merged.push(range);
  }
  return merged;
}
