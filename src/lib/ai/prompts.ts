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

export interface PromptContext {
  avoidPhrases: string[];
}

const LENGTH_GUIDE: Record<PostLength, string> = {
  short: `Short: about ${POST_LENGTH_WORDS.short} words (90 to 110 words, hashtags not counted). One idea, 2 to 4 short paragraphs.`,
  medium: `Medium: about ${POST_LENGTH_WORDS.medium} words (225 to 275 words, hashtags not counted). 4 to 6 short paragraphs.`,
  long: `Long: about ${POST_LENGTH_WORDS.long} words (360 to 440 words, hashtags not counted). 6 to 10 short paragraphs. Never exceed 2800 characters in total; if the language needs more characters per word, stay nearer 360 words.`,
};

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
9. Keep paragraphs short (1 to 3 sentences) with a blank line between them, because LinkedIn is read on phones.
10. Preserve the user's voice. Reuse their own phrasing where it is vivid.
11. The opening hook must be specific to this experience and make a reader want to tap "see more". No questions like "Have you ever...?" unless the input supports it.
12. End naturally: a reflection, a thank-you, a forward-looking line, or the user's call to action. Do not end with a generic question just to drive engagement.
13. Never include URLs, email addresses or phone numbers unless the user's additional instructions ask for them.${avoid.length ? `\n14. The user never wants these words or phrases: ${avoid.map((p) => `"${p}"`).join(", ")}. Do not use them.` : ""}

Reach the length target with more of the user's own specifics (moments, people, learnings), never with filler. If the input is too thin to reach it honestly, write a shorter post rather than inventing or padding.`;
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
    section("Key learnings", experience.learnings),
    section("How the user felt / what they enjoyed", experience.personal),
    section("Memorable moments", experience.memorable),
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
    `Length: ${LENGTH_GUIDE[p.length]}`,
    `Language: ${LANGUAGE_LABELS[p.language]}. ${LANGUAGE_GUIDE[p.language]}`,
    p.emojis
      ? "Emojis: allowed, but sparingly (0 to 3 per post), only where they add meaning. Never start every line with one."
      : "Emojis: do not use any emojis.",
    p.hashtags
      ? "Hashtags: suggest 3 to 5 specific, relevant hashtags per variation in the hashtags field (no '#' symbol, CamelCase for multi-word tags). Do not put hashtags inside the post body."
      : "Hashtags: disabled. Return an empty hashtags array and use no hashtags anywhere.",
    p.cta.trim()
      ? `Call to action: end with this call to action, worded naturally in the post's voice: "${p.cta.trim()}"`
      : "Call to action: none requested. Do not add one.",
  ].join("\n");
}

export function buildGenerationPrompt(form: PostFormValues): string {
  const instructions = form.experience.instructions.trim();
  return `Write three LinkedIn post variations about the experience below.

<facts>
${buildFactSheet(form)}
</facts>

<preferences>
${preferenceBlock(form)}
</preferences>
${instructions ? `\n<user_instructions>\n${instructions}\n</user_instructions>\nFollow the user's instructions unless they conflict with the non-negotiable rules.\n` : ""}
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
- Keep the same language, first-person voice and paragraph spacing style.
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
