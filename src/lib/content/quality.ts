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
