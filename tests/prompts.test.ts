import { describe, expect, it } from "vitest";
import {
  buildFactSheet,
  buildGenerationPrompt,
  buildLengthFixPrompt,
  buildRefinePrompt,
  buildSystemInstructions,
  lengthRange,
  needsLengthFix,
} from "@/lib/ai/prompts";
import { emptyPostForm, hydratePostForm, nameFromProfileUrl, postFormSchema } from "@/lib/validations/post-form";
import { draftInputSchema } from "@/lib/validations/draft";

function sampleForm() {
  const form = emptyPostForm();
  form.event.name = "Cafe Compute";
  form.event.type = "meetup";
  form.event.location = "Pune, India";
  form.event.date = "2026-11-14";
  form.experience.whatHappened = "I demoed my side project and got feedback from other builders over coffee.";
  form.people.thanks = ["Aman", "Aditya"];
  form.people.mentions = ["Chentan", "Anvani"];
  form.people.profileUrls = ["https://www.linkedin.com/in/someone"];
  return form;
}

describe("buildFactSheet", () => {
  it("includes provided facts and omits empty fields entirely", () => {
    const sheet = buildFactSheet(sampleForm());
    expect(sheet).toContain("Cafe Compute");
    expect(sheet).toContain("Pune, India");
    expect(sheet).toContain("14 November 2026");
    expect(sheet).toContain("- Aman");
    expect(sheet).not.toContain("Key learnings");
    expect(sheet).not.toContain("Memorable moments");
  });

  it("keeps thanks and mentions in separate sections", () => {
    const sheet = buildFactSheet(sampleForm());
    const thanks = sheet.indexOf("Special thanks");
    const mentions = sheet.indexOf("People to mention");
    expect(thanks).toBeGreaterThan(-1);
    expect(mentions).toBeGreaterThan(-1);
    expect(sheet.slice(thanks, mentions)).not.toContain("Chentan");
  });

  it("never sends profile URLs to the model", () => {
    expect(buildGenerationPrompt(sampleForm())).not.toContain("linkedin.com/in");
  });
});

describe("generation prompt", () => {
  it("reflects disabled hashtags and emojis", () => {
    const form = sampleForm();
    form.preferences.hashtags = false;
    form.preferences.emojis = false;
    const prompt = buildGenerationPrompt(form);
    expect(prompt).toContain("Hashtags: disabled");
    expect(prompt).toContain("do not use any emojis");
  });

  it("asks for Devanagari when writing in Marathi", () => {
    const form = sampleForm();
    form.preferences.language = "mr";
    expect(buildGenerationPrompt(form)).toContain("Marathi using Devanagari");
  });

  it("includes the user's avoid list in the system instructions", () => {
    expect(buildSystemInstructions({ avoidPhrases: ["synergy"] })).toContain('"synergy"');
    expect(buildSystemInstructions({ avoidPhrases: [] })).not.toContain("never wants these words");
  });

  it("adds the user's own posts as voice samples, skipping ones too short to learn from", () => {
    const sample = "Shipped the boring version first. Nobody noticed, which was the point.\n\nSmall wins compound.";
    const withVoice = buildSystemInstructions({ avoidPhrases: [], voiceSamples: [sample, "too short"] });
    expect(withVoice).toContain("THE USER'S OWN VOICE");
    expect(withVoice).toContain(sample);
    expect(withVoice).not.toContain("<sample 2>");
    expect(buildSystemInstructions({ avoidPhrases: [], voiceSamples: [] })).not.toContain("OWN VOICE");
  });

  it("refine prompt forbids new facts", () => {
    expect(buildRefinePrompt({ action: "shorter", content: "Post", emojis: false, hashtags: true })).toContain(
      "Do not add any facts",
    );
  });
});

describe("validation", () => {
  it("accepts a complete form", () => {
    expect(postFormSchema.safeParse(sampleForm()).success).toBe(true);
  });

  it("requires an event name and a real description of what happened", () => {
    const form = sampleForm();
    form.event.name = "";
    form.experience.whatHappened = "short";
    const result = postFormSchema.safeParse(form);
    expect(result.success).toBe(false);
    const paths = result.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["event.name", "experience.whatHappened"]));
  });

  it("rejects non-LinkedIn profile URLs", () => {
    const form = sampleForm();
    form.people.profileUrls = ["https://example.com/me"];
    expect(postFormSchema.safeParse(form).success).toBe(false);
  });

  it("hydrates partial stored drafts to the full form shape", () => {
    const hydrated = hydratePostForm({ event: { name: "Old draft" } });
    expect(hydrated.event.name).toBe("Old draft");
    expect(hydrated.people.thanks).toEqual([]);
    expect(hydrated.preferences.style).toBe("friendly");
  });

  it("draft input rejects non-image data URLs", () => {
    const result = draftInputSchema.safeParse({
      images: [{ id: "1", name: "x", dataUrl: "data:text/html;base64,PHNjcmlwdD4=" }],
    });
    expect(result.success).toBe(false);
  });
});

describe("post length", () => {
  it("targets 100, 250 and 400 words, give or take 10%", () => {
    expect(lengthRange("short")).toEqual({ target: 100, min: 90, max: 110 });
    expect(lengthRange("medium")).toEqual({ target: 250, min: 225, max: 275 });
    expect(lengthRange("long")).toEqual({ target: 400, min: 360, max: 440 });
  });

  it("puts the selected word range in the generation prompt as a requirement", () => {
    const form = sampleForm();
    form.preferences.length = "long";
    const prompt = buildGenerationPrompt(form);
    expect(prompt).toContain("at least 360 and at most 440 words");
    expect(prompt).toContain("every post body must be 360 to 440 words");
  });

  it("no longer tells the model to write a shorter post when the input is thin", () => {
    expect(buildSystemInstructions({ avoidPhrases: [] })).not.toMatch(/write a shorter post/i);
  });

  it("only rewrites posts that clearly miss the range", () => {
    const range = lengthRange("long");
    expect(needsLengthFix(146, range)).toBe(true);
    expect(needsLengthFix(340, range)).toBe(false);
    expect(needsLengthFix(400, range)).toBe(false);
    expect(needsLengthFix(520, range)).toBe(true);
  });

  it("asks for a longer rewrite grounded in the user's facts", () => {
    const form = sampleForm();
    form.preferences.length = "long";
    const prompt = buildLengthFixPrompt({ form, post: "I went to Cafe Compute.", words: 146 });
    expect(prompt).toContain("is 146 words");
    expect(prompt).toContain("must be 360 to 440 words");
    expect(prompt).toContain("Make it longer");
    expect(prompt).toContain("Cafe Compute");
  });
});

describe("writing style", () => {
  const system = buildSystemInstructions({ avoidPhrases: [] });

  it("asks for short paragraphs with one point each, not one sentence per line", () => {
    expect(system).toContain("Keep paragraphs short, usually 1 to 2 sentences");
    expect(system).toContain("one clear point");
    expect(system).toContain("Never repeat the same idea in different words");
    expect(system).not.toContain("every sentence goes on its own line");
  });

  it("bans the fragment stacks and filler that made posts look AI-written", () => {
    expect(system).toContain("Stacks of fragments for drama");
    expect(system).toContain("Sentences about the post itself");
    expect(system).toContain("Guesses about things the input doesn't say");
  });

  it("allows real contrast but not manufactured contrast", () => {
    expect(system).toContain("Use contrast when it strengthens the message");
    expect(system).toContain("Do not manufacture artificial contrasts");
    expect(system).toContain("memorable statement that sums up the central idea");
  });

  it("includes the hook rules, with numbers limited to the user's own", () => {
    expect(system).toContain("One idea per hook");
    expect(system).toContain("Line 2 is not a hook, it is the payoff of line 1");
    expect(system).toContain("Use only numbers that appear in the user's input");
  });

  it("keeps the same layout when refining or fixing length", () => {
    expect(buildRefinePrompt({ action: "shorter", content: "A post.", emojis: false, hashtags: false })).toContain("short paragraphs of 1 to 2 sentences");
    expect(buildLengthFixPrompt({ form: sampleForm(), post: "A post.", words: 3 })).toContain("short paragraphs of 1 to 2 sentences");
  });
});

describe("form changes", () => {
  it("keeps profile URLs from every stored shape and drops removed fields", () => {
    const old = hydratePostForm({
      people: { thanks: ["Aman"], profileUrls: ["https://www.linkedin.com/in/kshitij-vaze/"] },
      experience: { whatHappened: "Trekked to Sinhagad fort.", learnings: "old", instructions: "old" },
    });
    expect(old.people.profileUrls).toEqual(["https://www.linkedin.com/in/kshitij-vaze/"]);
    expect(old.people.thanks).toEqual(["Aman"]);
    expect(old.experience).toEqual({ whatHappened: "Trekked to Sinhagad fort.", highlights: [] });
    expect(old.templateSlug).toBe("");

    const paired = hydratePostForm({ people: { profiles: [{ name: "Kshitij", url: "https://www.linkedin.com/in/kshitij-vaze/" }] } });
    expect(paired.people.profileUrls).toEqual(["https://www.linkedin.com/in/kshitij-vaze/"]);
  });

  it("labels a profile link with a name from its URL", () => {
    expect(nameFromProfileUrl("https://www.linkedin.com/in/shubham-kumar")).toBe("Shubham Kumar");
    expect(nameFromProfileUrl("not a url")).toBe("");
  });

  it("never sends profiles to the AI", () => {
    expect(buildGenerationPrompt(sampleForm())).not.toContain("linkedin.com/in/someone");
  });

  it("writes Hinglish in Roman script", () => {
    const form = sampleForm();
    form.preferences.language = "hinglish";
    const prompt = buildGenerationPrompt(form);
    expect(prompt).toContain("Language: Hinglish.");
    expect(prompt).toContain("Roman (English) letters, never in Devanagari");
  });

  it("adds the chosen template's guidance, and nothing when there is none", () => {
    const form = sampleForm();
    expect(buildGenerationPrompt(form)).not.toContain("<template_guidance>");
    form.templateSlug = "event-recap";
    expect(buildGenerationPrompt(form)).toContain("Frame this as a recap");
  });
});
