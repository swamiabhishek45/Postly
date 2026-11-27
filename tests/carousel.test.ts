import { describe, expect, it } from "vitest";
import { fitFontSize, slidesFromPost } from "@/lib/carousel/split";
import { carouselSchema } from "@/lib/carousel/types";
import { decodePdfDataUrl, documentContent } from "@/lib/linkedin/media";
import { checkPostQuality } from "@/lib/content/quality";
import { buildGenerationPrompt } from "@/lib/ai/prompts";
import { emptyPostForm, hydratePostForm } from "@/lib/validations/post-form";

const POST = `Our team shipped a working demo in 24 hours.

At 3 a.m. the payment flow broke on every second request, and we had to choose between cutting the feature or finding the race condition.

What I'm taking away:
1. Write the boring test first.
2. Say "I don't know" early.
3. Sleep is a feature.

Thank you to my teammates for staying calm.

#Hackathon #Teamwork`;

describe("slidesFromPost", () => {
  const slides = slidesFromPost(POST, { eyebrow: "HackPune" });

  it("makes a cover from the first line and a closing slide from the last paragraph", () => {
    expect(slides[0]).toMatchObject({ layout: "cover", title: "Our team shipped a working demo in 24 hours.", eyebrow: "HackPune" });
    expect(slides.at(-1)).toMatchObject({ layout: "outro", title: "Thank you to my teammates for staying calm." });
  });

  it("turns bulleted paragraphs into list slides and drops hashtags", () => {
    const list = slides.find((s) => s.layout === "list");
    expect(list?.title).toBe("What I'm taking away:");
    expect(list?.items).toEqual(["Write the boring test first.", 'Say "I don\'t know" early.', "Sleep is a feature."]);
    expect(JSON.stringify(slides)).not.toContain("#Hackathon");
  });

  it("keeps a long single sentence whole instead of cutting it off", () => {
    const point = slides.find((s) => s.layout === "point");
    expect(point?.title).toBe("");
    expect(point?.body).toContain("finding the race condition.");
  });

  it("splits a long multi-sentence paragraph into a headline and supporting text", () => {
    const [, point] = slidesFromPost(
      "Hook line\n\nWe rebuilt the onboarding flow in a week. Most of that week went into talking to five new users and watching where they got stuck.\n\nThanks!",
    );
    expect(point).toMatchObject({ layout: "point", title: "We rebuilt the onboarding flow in a week." });
    expect(point?.body).toMatch(/^Most of that week/);
  });

  it("produces slides that pass the carousel schema", () => {
    const parsed = carouselSchema.safeParse({
      slides,
      design: { theme: "paper", showSignature: true, showNumbers: true, name: "A", handle: "" },
    });
    expect(parsed.success).toBe(true);
  });

  it("handles an empty post", () => {
    expect(slidesFromPost("   ")).toHaveLength(1);
  });
});

describe("fitFontSize", () => {
  it("keeps the base size for short text and shrinks long text down to the minimum", () => {
    expect(fitFontSize("Short", 90, 50, 40)).toBe(90);
    expect(fitFontSize("x".repeat(160), 90, 50, 40)).toBe(50);
    const mid = fitFontSize("x".repeat(60), 90, 50, 40);
    expect(mid).toBeLessThan(90);
    expect(mid).toBeGreaterThan(50);
  });
});

describe("PDF documents for LinkedIn", () => {
  it("accepts only real PDFs", () => {
    const pdf = `data:application/pdf;base64,${Buffer.from("%PDF-1.7\n...").toString("base64")}`;
    expect(decodePdfDataUrl(pdf)?.length).toBeGreaterThan(5);
    const fake = `data:application/pdf;base64,${Buffer.from("<html>").toString("base64")}`;
    expect(decodePdfDataUrl(fake)).toBeNull();
    expect(decodePdfDataUrl("data:image/png;base64,AAAA")).toBeNull();
  });

  it("builds the post media content with a title", () => {
    expect(documentContent("urn:li:document:1", "  My slides ")).toEqual({ media: { id: "urn:li:document:1", title: "My slides" } });
    expect(documentContent("urn:li:document:1", "").media.title).toBe("Carousel");
  });
});

describe("hook length check", () => {
  it("warns when the first line runs past the fold", () => {
    expect(checkPostQuality(`${"a".repeat(220)}\n\nMore`).some((i) => i.id === "long-hook")).toBe(true);
    expect(checkPostQuality("A short hook.\n\nThen the rest of a much longer post.").some((i) => i.id === "long-hook")).toBe(false);
  });
});

describe("post formats", () => {
  it("adds format guidance to the prompt, and nothing for auto", () => {
    const form = emptyPostForm({ format: "do-dont" });
    form.event.name = "Demo day";
    form.experience.whatHappened = "I pitched our app and changed the deck halfway through the day.";
    expect(buildGenerationPrompt(form)).toContain("Do this, not that");
    expect(buildGenerationPrompt({ ...form, preferences: { ...form.preferences, format: "auto" } })).not.toContain("Post format");
  });

  it("gives older drafts the auto format", () => {
    expect(hydratePostForm({ preferences: { style: "casual" } }).preferences.format).toBe("auto");
  });
});
