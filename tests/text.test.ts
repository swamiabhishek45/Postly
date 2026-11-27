import { describe, expect, it } from "vitest";
import {
  composePost,
  countCharacters,
  hasHashtag,
  normalizeHashtags,
  removeEmDashes,
  sanitizeGeneratedPost,
  splitTrailingHashtags,
  stripEmojis,
  toggleHashtag,
} from "@/lib/content/text";
import { checkPostQuality } from "@/lib/content/quality";

describe("removeEmDashes", () => {
  it("replaces spaced and unspaced em dashes with commas", () => {
    expect(removeEmDashes("It was great — really great")).toBe("It was great, really great");
    expect(removeEmDashes("fast—and fun")).toBe("fast, and fun");
  });
  it("drops leading dashes used as bullets", () => {
    expect(removeEmDashes("— first\n— second")).toBe("first\nsecond");
  });
  it("does not leave a comma before punctuation", () => {
    expect(removeEmDashes("We shipped it —.")).toBe("We shipped it.");
  });
  it("keeps en dashes in ranges", () => {
    expect(removeEmDashes("10–12 June")).toBe("10–12 June");
  });
});

describe("emoji handling", () => {
  it("strips emoji including ZWJ sequences and flags", () => {
    expect(stripEmojis("Great day 🎉 with the team 👩‍💻 in 🇮🇳")).toBe("Great day with the team in");
  });
  it("keeps digits, # and punctuation", () => {
    expect(stripEmojis("#1 at 9:30!")).toBe("#1 at 9:30!");
  });
  it("counts an emoji as one character", () => {
    expect(countCharacters("hi 👩‍💻")).toBe(4);
  });
});

describe("hashtags", () => {
  it("normalises, camel-cases, dedupes and limits", () => {
    expect(normalizeHashtags(["#ai", "machine learning", "AI", "open-source", "#2026", "web dev", "extra"], 4)).toEqual([
      "ai",
      "machineLearning",
      "openSource",
      "webDev",
    ]);
  });

  it("splits trailing hashtag lines from the body", () => {
    const { body, hashtags } = splitTrailingHashtags("A great day.\n\nThanks all.\n\n#Pune #Community\n#Tech");
    expect(body).toBe("A great day.\n\nThanks all.");
    expect(hashtags).toEqual(["#Pune", "#Community", "#Tech"]);
  });

  it("leaves inline hashtags in the body", () => {
    expect(splitTrailingHashtags("Loved #ReactConf this year.").hashtags).toEqual([]);
  });

  it("toggles a hashtag on and off", () => {
    const base = composePost("Body text.", ["Pune"]);
    const added = toggleHashtag(base, "Community");
    expect(added).toBe("Body text.\n\n#Pune #Community");
    expect(hasHashtag(added, "community")).toBe(true);
    const removed = toggleHashtag(added, "Pune");
    expect(removed).toBe("Body text.\n\n#Community");
  });

  it("removes inline hashtags without leaving double spaces", () => {
    expect(toggleHashtag("Loved #Pune today", "Pune")).toBe("Loved today");
  });

  it("keeps Devanagari combining marks in hashtags", () => {
    expect(normalizeHashtags(["#पुणे", "मराठी भाषा"])).toEqual(["पुणे", "मराठीभाषा"]);
    expect(splitTrailingHashtags("छान दिवस\n\n#पुणे #मराठी").hashtags).toEqual(["#पुणे", "#मराठी"]);
    expect(hasHashtag("छान #पुणे", "पुणे")).toBe(true);
  });

  it("does not match a hashtag that is a prefix of another", () => {
    expect(hasHashtag("Loved #ReactConf", "React")).toBe(false);
  });
});

describe("sanitizeGeneratedPost", () => {
  it("applies em dash and emoji rules and tidies whitespace", () => {
    expect(sanitizeGeneratedPost("Hello — world 🚀\n\n\n\nBye  ", { emojis: false })).toBe("Hello, world\n\nBye");
    expect(sanitizeGeneratedPost("Ship it 🚀", { emojis: true })).toBe("Ship it 🚀");
  });
});

describe("checkPostQuality", () => {
  it("flags over-limit posts, em dashes, cliché openers and avoided phrases", () => {
    const ids = checkPostQuality(`I'm thrilled to announce — a new synergy. ${"x".repeat(3000)}`, ["synergy"]).map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["too-long", "em-dash", "cliche-opener", "avoid-synergy"]));
  });
  it("matches avoided phrases on word boundaries only", () => {
    expect(checkPostQuality("We used leverage-free tools", ["verage"])).toHaveLength(0);
  });
  it("returns nothing for empty text", () => {
    expect(checkPostQuality("")).toEqual([]);
  });
});

describe("findTells", () => {
  it("finds em dashes, AI phrases, cliché openers and avoid-list words without overlaps", async () => {
    const { findTells } = await import("@/lib/content/quality");
    const text = "I'm excited to share that this was a game-changer — truly. Synergy everywhere.";
    const tells = findTells(text, ["truly", "synergy"]);
    const words = tells.map((t) => text.slice(t.start, t.end));
    expect(words).toEqual(["I'm excited to share", "game-changer", "—", "truly", "Synergy"]);
    expect(tells.find((t) => text.slice(t.start, t.end) === "truly")?.reason).toBe("On your avoid list");
  });

  it("doesn't match inside other words", async () => {
    const { findTells } = await import("@/lib/content/quality");
    expect(findTells("We unlocked the leverage-free plan", [])).toHaveLength(1); // "leverage" yes, "unlocked" no
  });
});

describe("foldIndex", () => {
  it("cuts by characters only (210), not by line count", async () => {
    const { foldIndex } = await import("@/lib/content/text");
    expect(foldIndex("one\ntwo\nthree\nfour\nfive")).toBeNull();
    const long = `${"word ".repeat(50)}end`;
    const cut = foldIndex(long)!;
    expect(cut).toBeLessThanOrEqual(210);
    expect(cut).toBeGreaterThan(200);
  });
});

describe("hydratePostForm", () => {
  it("turns an old call to action into the writing direction", async () => {
    const { hydratePostForm } = await import("@/lib/validations/post-form");
    const form = hydratePostForm({ preferences: { cta: "Join us next month" } });
    expect(form.preferences.direction).toBe("End with: Join us next month");
    expect("cta" in form.preferences).toBe(false);
  });
});
