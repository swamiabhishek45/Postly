import { blankSlide, MAX_SLIDES, type CarouselSlide } from "./types";

const BULLET = /^\s*(?:[-*•·]|\d{1,2}[.)])\s+/;
const HASHTAG_LINE = /^(?:\s*#[\p{L}\p{M}\p{N}_]+)+\s*$/u;

function firstSentence(text: string) {
  const match = /^([\s\S]{20,160}?[.!?])(\s|$)/.exec(text);
  return match ? match[1].trim() : null;
}

function clip(text: string, max: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/**
 * Turn a finished post into slides without AI: the first line becomes the cover,
 * each paragraph a slide (bulleted paragraphs become lists), and a closing slide
 * ends it. Nothing is reworded beyond trimming, so it only ever uses the user's text.
 */
export function slidesFromPost(post: string, options: { eyebrow?: string } = {}): CarouselSlide[] {
  const lines = post.replace(/\r/g, "").split("\n");
  const kept = lines.filter((line) => !HASHTAG_LINE.test(line));
  const paragraphs = kept
    .join("\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!paragraphs.length) return [{ ...blankSlide("cover") }];

  const [first, ...rest] = paragraphs;
  const firstLines = first!.split("\n");
  const cover: CarouselSlide = {
    ...blankSlide("cover"),
    eyebrow: clip(options.eyebrow ?? "", 60),
    title: clip(firstLines[0]!, 140),
    body: clip(firstLines.slice(1).join(" "), 220),
  };

  const middle: CarouselSlide[] = [];
  for (const paragraph of rest) {
    const pLines = paragraph.split("\n").map((l) => l.trim()).filter(Boolean);
    const bullets = pLines.filter((l) => BULLET.test(l));
    if (bullets.length >= 2) {
      const heading = pLines.find((l) => !BULLET.test(l)) ?? "";
      middle.push({ ...blankSlide("list"), title: clip(heading, 120), items: bullets.slice(0, 6).map((l) => clip(l.replace(BULLET, ""), 150)) });
      continue;
    }
    const text = pLines.join(" ");
    if (text.length <= 110) {
      middle.push({ ...blankSlide("point"), title: clip(text, 120) });
    } else {
      const lead = firstSentence(text);
      // A single long sentence stays whole as supporting text rather than being cut off in the headline.
      middle.push(
        lead && lead.length < text.length - 10
          ? { ...blankSlide("point"), title: clip(lead, 140), body: clip(text.slice(lead.length), 300) }
          : { ...blankSlide("point"), body: clip(text, 360) },
      );
    }
  }

  // The last paragraph usually closes the post, so it becomes the closing slide.
  const closing = middle.length > 1 ? middle.pop()! : null;
  const outro: CarouselSlide = {
    ...blankSlide("outro"),
    title: closing?.title || "Thanks for reading",
    body: closing ? closing.body : "",
  };

  return [cover, ...middle.slice(0, MAX_SLIDES - 2), outro];
}

/** Scale a font size down for longer text so it fits the slide. */
export function fitFontSize(text: string, base: number, min: number, comfortableChars: number) {
  const length = text.trim().length;
  if (length <= comfortableChars) return base;
  return Math.max(min, Math.round(base * Math.sqrt(comfortableChars / length)));
}
