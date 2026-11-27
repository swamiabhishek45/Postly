import {
  EVENT_TYPE_LABELS,
  LANGUAGE_LABELS,
  POST_LENGTH_WORDS,
  type PostFormat,
  type PostFormValues,
  type PostLength,
  type Language,
  type WritingStyle,
  type Tone,
} from "@/lib/validations/post-form";
import { CLICHE_OPENERS } from "@/lib/content/quality";
import { getTemplate } from "@/lib/templates";

export interface PromptContext {
  avoidPhrases: string[];
  /** Posts the user wrote themselves: match their rhythm, never their facts. */
  voiceSamples?: string[];
}

function voiceSection(samples: string[] | undefined): string {
  const usable = (samples ?? []).map((s) => s.trim()).filter((s) => s.length >= 40);
  if (!usable.length) return "";
  return `

THE USER'S OWN VOICE
Below are posts the user wrote themselves. Match how they write: sentence length, line breaks, how formal they are, how they open and close, whether they use emojis or hashtags. Do not copy their sentences, topics or facts; facts come only from the fact sheet.
${usable.map((s, i) => `<sample ${i + 1}>\n${s}\n</sample ${i + 1}>`).join("\n")}`;
}

/** The accepted word range for a length: the target, give or take 10%. Hashtags don't count. */
export function lengthRange(length: PostLength): { target: number; min: number; max: number } {
  const target = POST_LENGTH_WORDS[length];
  return { target, min: Math.round(target * 0.9), max: Math.round(target * 1.1) };
}

/**
 * Whether a post's word count is far enough from the target to rewrite it.
 * Looser than the range the prompt asks for, so near misses aren't sent back.
 */
export function needsLengthFix(words: number, range: { min: number; max: number }): boolean {
  return words < range.min * 0.92 || words > range.max * 1.08;
}

const PARAGRAPHS: Record<PostLength, string> = {
  short: "One main idea, roughly 4 to 6 short paragraphs.",
  medium: "Roughly 8 to 12 short paragraphs.",
  long: "Roughly 12 to 18 short paragraphs. Never exceed 2800 characters in total.",
};

function lengthGuide(length: PostLength): string {
  const { target, min, max } = lengthRange(length);
  return `about ${target} words: at least ${min} and at most ${max} words in the post body, hashtags not counted. ${PARAGRAPHS[length]}`;
}

/** How to reach a word target without inventing anything. */
const DEPTH_GUIDE = `Reach the word target by going deeper into what the user gave you, never by inventing facts and never with filler sentences that say nothing. Ways to add honest depth:
- Slow down on the moments and details in the input: what it was like to be there, what stood out, what they noticed.
- Explain why it mattered to the user, what it changed in how they think, and what they will do differently or take forward.
- Expand each learning, highlight and thank-you into its own short paragraph with the reason behind it.
- Add a reflection a reader could use (for example, why showing up to events like this is worth it), framed as the user's own view.
These are the user's reflections on their own experience, not new facts: no new events, people, quotes, numbers, outcomes or roles.
Every added paragraph must say something new. Depth comes from reasons and specifics, never from rephrasing an earlier point or guessing.`;

/** Kept in one place so generation, refining and length fixes all ask for the same layout. */
const LAYOUT_RULE = "Keep the layout: short paragraphs of 1 to 2 sentences, one clear point each, with a blank line between them.";

const WRITING_STYLE = `WRITING STYLE
- Use natural, conversational language with simple but professional vocabulary.
- Keep paragraphs short, usually 1 to 2 sentences, with a blank line between them, because LinkedIn is read on phones.
- Give each paragraph one clear point. Break long explanations into smaller paragraphs.
- Use a standalone one-sentence paragraph for an important insight, so it stands out. Save this for the few lines that matter most.
- Write full sentences. Cut unnecessary adjectives and filler words.
- Never repeat the same idea in different words. Each paragraph must add something the reader hasn't seen yet.
- Keep a natural reading rhythm: mix one- and two-sentence paragraphs, and short and longer sentences.

AVOID THESE PATTERNS (they make a post read as AI-written)
- Stacks of fragments for drama, such as "No big storyline. No dramatic reveal. Just a meetup.", and one-word lines such as "Simple." or "Honestly."
- Sentences about the post itself, such as "That is the honest version.", "Here's the thing." or "Let me explain."
- Guesses about things the input doesn't say, such as "It sounds like…" or "I imagine…".
- Restating the hook or the central idea again in new words.

CONTRAST AND MEMORABLE LINES
- Use contrast when it strengthens the message: set what someone might expect against what the user actually found. Put each half on its own line in the same paragraph, for example:
  "It's not about writing more code.
  It's about solving the right problem."
  "The advantage isn't moving faster.
  It's learning faster."
  These examples show the shape only. Never reuse their wording or topic.
- Write one memorable statement that sums up the central idea, as its own paragraph, near the end or right after the hook.
- Do not manufacture artificial contrasts. Use at most one or two per post, and only when the input supports both sides. Never contrast with something nobody believed.`;

const STYLE_GUIDE: Record<WritingStyle, string> = {
  formal: "Formal: complete sentences, measured vocabulary, no slang, restrained enthusiasm.",
  casual: "Casual: relaxed and conversational, contractions welcome, like talking to a peer.",
  friendly: "Friendly: warm and approachable, generous toward others, easy to read.",
  excited: "Excited: genuine energy and momentum, but earned by specifics rather than adjectives or exclamation marks (at most two).",
  storytelling: "Storytelling: narrative flow, concrete moments in order, show rather than tell.",
};

const TONE_GUIDE: Record<Tone, string> = {
  professional: "Professional: focus on substance, takeaways and relevance to the reader's work.",
  personal: "Personal: centre the writer's own perspective, feelings and growth.",
  community: "Community-focused: emphasise the people, the organisers and the shared experience.",
  technical: "Technical: be precise about tools, concepts and what was built or learned. Use correct terminology.",
};

const LANGUAGE_GUIDE: Record<Language, string> = {
  en: "Write in natural English.",
  hi: "Write the post in natural, conversational Hindi using Devanagari script. Keep names, event names, product names and technical terms as the user wrote them. Hashtags may stay in English.",
  hinglish:
    "Write the post in natural Hinglish: the everyday mix of Hindi and English that Indian professionals use with peers, written entirely in Roman (English) letters, never in Devanagari. Use English for professional and technical terms and full sentences where they read naturally, and Hindi for connecting words, feelings and expressions (for example: \"Kal Cafe Compute gaya tha, and honestly, maza aa gaya.\"). Keep it easy to read and professional, not slangy. Keep names, event names, product names and technical terms as the user wrote them. Hashtags stay in English.",
  mr: "Write the post in natural, conversational Marathi using Devanagari script. Keep names, event names, product names and technical terms as the user wrote them. Hashtags may stay in English.",
};

export function buildSystemInstructions(context: PromptContext): string {
  const avoid = context.avoidPhrases.filter(Boolean);
  return `You are a skilled ghostwriter who helps people turn their real experiences into LinkedIn posts that sound like them, not like AI.

NON-NEGOTIABLE RULES
1. Always write in the first person, as the user.
2. Use only facts the user provided. Never invent experiences, conversations, quotes, speakers, numbers, outcomes, awards, job titles or achievements. If a detail is not in the input, it does not exist.
3. Never exaggerate the user's contribution or role. If they attended, they attended; they did not "lead" or "organise" unless they said so.
4. Mention people only in ways the input supports. If no context is given for a person, use a neutral line (for example, "It was great to see X and Y there") and never attribute statements, roles or actions to them.
5. Keep "special thanks" and "people to mention" distinct: thanks expresses gratitude; mentions are references. Write names as plain text. Never add "@" before names.
6. Do not use em dashes (—) anywhere. Use commas, full stops or parentheses instead.
7. Avoid generic AI openings and filler, including: ${CLICHE_OPENERS.map((p) => `"${p}"`).join(", ")}, "I'm thrilled to announce" (unless the user is genuinely announcing something), "delighted", "game-changer", "synergy", "leverage" (as a verb), "unlock", "journey" (unless literal), "deep dive", "a testament to".
8. Avoid corporate language, repetition and sentences that say nothing. Every sentence must carry a specific detail, feeling or takeaway from the input.
9. Preserve the user's voice. Reuse their own phrasing where it is vivid.
10. The hook is line 1. It must be specific to this experience and make a reader want to tap "see more":
   - One idea per hook. If it needs a comma splice to hold together, it is two ideas: keep the stronger one.
   - Line 2 is not a hook, it is the payoff of line 1. Never waste it on setup.
   - No question marks in line 1 unless the question is specific enough that only this user could ask it. Never "Have you ever...?".
   - Numbers beat adjectives: "$4,200" beats "a lot of money" every time. Use only numbers that appear in the user's input; never invent one to sound specific.
   - If the hook would work with any other person's name on it, it is not their hook. Anchor it in a detail only this user has.
11. End naturally: a reflection, a thank-you, a forward-looking line, or the user's call to action. Do not end with a generic question just to drive engagement.
12. Never include URLs, email addresses or phone numbers unless the user's additional instructions ask for them.${avoid.length ? `\n13. The user never wants these words or phrases: ${avoid.map((p) => `"${p}"`).join(", ")}. Do not use them.` : ""}

${WRITING_STYLE}

${DEPTH_GUIDE}${voiceSection(context.voiceSamples)}`;
}

function section(title: string, value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    const items = value.map((v) => v.trim()).filter(Boolean);
    return items.length ? `${title}:\n${items.map((i) => `- ${i}`).join("\n")}` : null;
  }
  const text = value?.trim();
  return text ? `${title}:\n${text}` : null;
}

/** Render the user's input as a clearly delimited fact sheet. Empty fields are omitted entirely. */
export function buildFactSheet(form: PostFormValues): string {
  const { event, people, experience } = form;
  const parts = [
    section("Event name", event.name),
    section("Event type", EVENT_TYPE_LABELS[event.type]),
    section("Location", event.location),
    section("Date", event.date ? formatDate(event.date) : undefined),
    section("What the event was about", event.description),
    section("What happened (the user's own account)", experience.whatHappened),
    section("Event highlights", experience.highlights),
    section("Special thanks to (express gratitude)", people.thanks),
    section("People to mention (reference naturally, no invented context)", people.mentions),
    section("Organizations involved", people.organizations),
  ].filter(Boolean);
  return parts.join("\n\n");
}

function formatDate(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

const FORMAT_GUIDE: Record<PostFormat, string | null> = {
  auto: null,
  lessons:
    "Lessons learned: after a short hook, give 2 to 5 numbered takeaways drawn only from the user's learnings and experience, each with the specific moment that taught it.",
  "how-to":
    "How-to: frame the post around steps or practical advice someone else could follow, based only on what the user did or learned. Use a short numbered list where it fits the variation.",
  story: "Story: build the post around one specific moment from the input, told in order, then what it meant to the user.",
  "do-dont":
    "Do this, not that: organise the post around 2 to 4 contrasts between what worked and what didn't, taken only from the user's experience. Never invent mistakes.",
  "behind-scenes":
    "Behind the scenes: show how things really came together (preparation, process, people, surprises), using only details the user gave.",
  milestone:
    "Milestone: share the win or first exactly as described, credit the people involved, and focus on what it took and what's next. No bragging, no exaggeration.",
  opinion:
    "My take: lead with a clear point of view the user's experience supports, back it with what they saw, and stay respectful. Do not invent statistics or opposing arguments.",
};

function preferenceBlock(form: PostFormValues): string {
  const p = form.preferences;
  const format = FORMAT_GUIDE[p.format ?? "auto"];
  return [
    ...(format ? [`Post format (every variation uses this shape, in its own voice): ${format}`] : []),
    `Base writing style (applies to all variations): ${STYLE_GUIDE[p.style]}`,
    `Tone: ${TONE_GUIDE[p.tone]}`,
    `Length: ${lengthGuide(p.length)}`,
    `Language: ${LANGUAGE_LABELS[p.language]}. ${LANGUAGE_GUIDE[p.language]}`,
    p.emojis
      ? "Emojis: allowed, but sparingly (0 to 3 per post), only where they add meaning. Never start every line with one."
      : "Emojis: do not use any emojis.",
    p.hashtags
      ? "Hashtags: suggest 3 to 5 specific, relevant hashtags per variation in the hashtags field (no '#' symbol, CamelCase for multi-word tags). Do not put hashtags inside the post body."
      : "Hashtags: disabled. Return an empty hashtags array and use no hashtags anywhere.",
    p.direction.trim()
      ? `How the user wants it written (follow this for structure, order, points and ending; it never adds facts beyond the fact sheet): """${p.direction.trim()}"""`
      : "Call to action: none requested. Do not add one.",
  ].join("\n");
}

export function buildGenerationPrompt(form: PostFormValues): string {
  const instructions = getTemplate(form.templateSlug)?.instructions.trim() ?? "";
  const range = lengthRange(form.preferences.length);
  return `Write three LinkedIn post variations about the experience below.

<facts>
${buildFactSheet(form)}
</facts>

<preferences>
${preferenceBlock(form)}
</preferences>
${instructions ? `\n<template_guidance>\n${instructions}\n</template_guidance>\nFollow this guidance for the angle of the post unless it conflicts with the non-negotiable rules.\n` : ""}
FIRST, decide the central message: the single most meaningful thing about this experience for the user, in one sentence.

THEN write three variations. They must differ in structure, opening and emphasis, not just wording:

1. professional: Clear and polished. Open with the key insight or outcome. Organise around 2 to 3 concrete takeaways or highlights. Thanks go near the end. Suits a reader skimming for substance.

2. storytelling: A personal narrative. Open inside a specific moment from the input (ideally a memorable moment or something that happened), then move through what happened in order, arrive at what it meant. No bullet points or lists.

3. casual: Friendly, conversational and community-focused. Open the way you'd tell a friend about it. Put the people, the atmosphere and the shared experience first. Lighter structure, shorter sentences.

For each variation return:
- title: 2 to 5 words describing its angle (in English)
- hook: the exact opening line of the post
- post: the complete post body, starting with the hook, without hashtags
- hashtags: as instructed above

LENGTH IS A HARD REQUIREMENT: every post body must be ${range.min} to ${range.max} words, even when the facts are brief. Count the words of each post before you answer and keep writing (with honest depth, as described in the rules) until it is in range.

All three must follow the preferences and rules, use only facts from <facts>, and each must stand on its own.`;
}

export const REFINE_ACTIONS = {
  shorter: {
    label: "Make it shorter",
    instruction:
      "Cut the post to roughly 60% of its current length. Keep the hook, the most specific details, the thanks and the ending. Remove anything generic first.",
  },
  engaging: {
    label: "Make it more engaging",
    instruction:
      "Make the post more engaging through specificity and rhythm: sharper verbs, varied sentence length, concrete details brought forward. Do not add hype, exclamation marks or engagement-bait questions.",
  },
  hook: {
    label: "Improve the opening hook",
    instruction:
      "Rewrite only the first one or two lines so the opening is specific, intriguing and true to the content. Keep the rest of the post unchanged except for minimal edits to flow from the new opening.",
  },
  natural: {
    label: "Make it sound more natural",
    instruction:
      "Make the post sound like a real person wrote it: plain words, contractions where natural, remove AI-sounding phrases, formulaic structure and over-polished transitions.",
  },
  professional: {
    label: "Make it more professional",
    instruction:
      "Raise the professionalism: clearer structure, precise wording, no slang, restrained enthusiasm. Keep it warm and first-person, not corporate.",
  },
  ending: {
    label: "Improve the ending",
    instruction:
      "Rewrite only the final paragraph so the post ends naturally and memorably: a reflection, a thank-you or a forward-looking line based on the content. No generic engagement question. Leave everything else unchanged.",
  },
  trim: {
    label: "Remove unnecessary sentences",
    instruction:
      "Delete sentences that repeat an idea, state the obvious or add no specific information. Do not rewrite the sentences that remain beyond what is needed for flow.",
  },
  simplify: {
    label: "Simplify the English",
    instruction:
      "Simplify the language: short sentences, common words, no idioms, easy for non-native readers. Keep the meaning and details intact. If the post is not in English, simplify it in its own language.",
  },
} as const;

export type RefineAction = keyof typeof REFINE_ACTIONS;
export const REFINE_ACTION_KEYS = Object.keys(REFINE_ACTIONS) as [RefineAction, ...RefineAction[]];

export function buildRefinePrompt({
  action,
  content,
  emojis,
  hashtags,
}: {
  action: RefineAction;
  content: string;
  emojis: boolean;
  hashtags: boolean;
}): string {
  return `Edit the LinkedIn post below.

Task: ${REFINE_ACTIONS[action].instruction}

Constraints:
- Edit only. Do not add any facts, names, numbers, events or claims that are not already in the post.
- Keep the same language and first-person voice.
- ${LAYOUT_RULE}
- ${emojis ? "Keep emoji use sparing." : "Do not use emojis."}
- ${hashtags ? "If the post ends with a line of hashtags, keep that line exactly as it is." : "Do not add hashtags."}
- No em dashes.
- Return the complete edited post in the post field, with nothing else.

<post>
${content}
</post>`;
}

export function buildCarouselPrompt(input: { post: string; slideCount: number | null; topic: string }): string {
  return `Turn this LinkedIn post into a swipeable carousel (a PDF document post, one idea per slide).

<post>
${input.post}
</post>
${input.topic ? `\nTopic or event: ${input.topic}\n` : ""}
RULES
- Use only what the post says. Never add facts, numbers, names, quotes or claims that aren't in it.
- ${input.slideCount ? `Exactly ${input.slideCount} slides.` : "Between 5 and 9 slides, fewer if the post is short."}
- Slide 1 is "cover": a specific hook drawn from the post's opening that makes people swipe. Optional short body.
- The last slide is "outro": the takeaway, thanks or what's next from the post's ending.
- In between, one idea per slide. Use "list" for a set of tips, steps or highlights; "quote" only for words the post itself quotes or a line from it worth repeating; "stat" only for a number that appears in the post; otherwise "point".
- Slides are read on phones: short headlines, no paragraphs, no hashtags, no emojis unless the post uses them, no em dashes.
- Write in the same language as the post. Keep names and technical terms exactly as written.`;
}

/**
 * Bring a generated post back into its word range. The facts go along so the
 * rewrite can add depth from the user's own input rather than invent it.
 */
export function buildLengthFixPrompt({ form, post, words }: { form: PostFormValues; post: string; words: number }): string {
  const { target, min, max } = lengthRange(form.preferences.length);
  const longer = words < min;
  return `The LinkedIn post below is ${words} words. It must be ${min} to ${max} words (aim for ${target}), not counting hashtags.

Rewrite it to that length.
${
  longer
    ? `- Make it longer by adding depth from <facts> and the user's reflections on them, as the rules describe. Do not repeat yourself or add empty sentences.`
    : `- Make it shorter by cutting the least specific sentences first.`
}
- Keep the hook, the voice, the structure, the language and every name and thank-you.
- ${LAYOUT_RULE}
- Use only facts from <facts>. No new events, people, quotes, numbers, outcomes or roles.
- ${form.preferences.emojis ? "Keep emoji use sparing." : "Do not use emojis."}
- No hashtags and no em dashes.
- Return the complete post body in the post field, with nothing else.

<facts>
${buildFactSheet(form)}
</facts>

<post>
${post}
</post>`;
}
