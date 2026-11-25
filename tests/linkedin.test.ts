import { describe, expect, it } from "vitest";
import { escapeLittleText, toLinkedInCommentary } from "@/lib/linkedin/commentary";
import { decodeImageDataUrl, imageContent } from "@/lib/linkedin/media";
import { isLinkedInProvider } from "@/lib/linkedin/scopes";

describe("LinkedIn commentary formatting", () => {
  it("escapes every reserved little-text character", () => {
    expect(escapeLittleText("a(b)[c]{d}<e>@f*g_h~i|j\\k")).toBe("a\\(b\\)\\[c\\]\\{d\\}\\<e\\>\\@f\\*g\\_h\\~i\\|j\\\\k");
  });

  it("converts hashtags to the hashtag template", () => {
    expect(toLinkedInCommentary("Great day #Pune #OpenSource")).toBe(
      "Great day {hashtag|\\#|Pune} {hashtag|\\#|OpenSource}",
    );
  });

  it("escapes reserved characters around hashtags", () => {
    expect(toLinkedInCommentary("Thanks (all) #Dev_Community!")).toBe(
      "Thanks \\(all\\) {hashtag|\\#|Dev\\_Community}!",
    );
  });

  it("does not treat numbers or mid-word # as hashtags", () => {
    expect(toLinkedInCommentary("Ranked #1 at C#")).toBe("Ranked \\#1 at C\\#");
  });

  it("supports non-Latin hashtags", () => {
    expect(toLinkedInCommentary("#पुणे")).toBe("{hashtag|\\#|पुणे}");
  });
});

describe("LinkedIn provider names", () => {
  it("matches Clerk's LinkedIn OIDC provider in both spellings", () => {
    expect(isLinkedInProvider("linkedin_oidc")).toBe(true);
    expect(isLinkedInProvider("oauth_linkedin_oidc")).toBe(true);
    expect(isLinkedInProvider("oauth_linkedin")).toBe(false);
    expect(isLinkedInProvider("google")).toBe(false);
  });
});

describe("LinkedIn image attachments", () => {
  it("decodes a JPEG data URL into bytes and a content type", () => {
    const decoded = decodeImageDataUrl(`data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff]).toString("base64")}`);
    expect(decoded?.contentType).toBe("image/jpeg");
    expect(Array.from(decoded?.bytes ?? [])).toEqual([0xff, 0xd8, 0xff]);
  });

  it("rejects formats LinkedIn can't ingest and malformed data", () => {
    expect(decodeImageDataUrl("data:image/webp;base64,AAAA")).toBeNull();
    expect(decodeImageDataUrl("data:image/png;base64,")).toBeNull();
    expect(decodeImageDataUrl("data:image/png;base64,not base64!")).toBeNull();
    expect(decodeImageDataUrl("https://example.com/a.png")).toBeNull();
  });

  it("uses media for one image and multiImage for several, keeping order", () => {
    expect(imageContent([])).toBeUndefined();
    expect(imageContent(["urn:li:image:a"])).toEqual({ media: { id: "urn:li:image:a" } });
    expect(imageContent(["urn:li:image:a", "urn:li:image:b"])).toEqual({
      multiImage: { images: [{ id: "urn:li:image:a" }, { id: "urn:li:image:b" }] },
    });
  });
});
