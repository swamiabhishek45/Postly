import { describe, expect, it } from "vitest";
import { buildFactSheet, buildGenerationPrompt, buildRefinePrompt, buildSystemInstructions } from "@/lib/ai/prompts";
import { emptyPostForm, hydratePostForm, postFormSchema } from "@/lib/validations/post-form";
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
