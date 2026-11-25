import { describe, expect, it } from "vitest";
import { escapeLittleText, toLinkedInCommentary } from "@/lib/linkedin/commentary";
import { safeReturnTo } from "@/lib/linkedin/oauth-state";
import { decodeImageDataUrl, imageContent } from "@/lib/linkedin/media";
import { decryptSecret, encryptSecret } from "@/lib/crypto";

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

describe("OAuth return path", () => {
  it("only allows same-origin relative paths", () => {
    expect(safeReturnTo("/create?draft=1")).toBe("/create?draft=1");
    expect(safeReturnTo("https://evil.com")).toBe("/settings");
    expect(safeReturnTo("//evil.com")).toBe("/settings");
    expect(safeReturnTo("/\\evil.com")).toBe("/settings");
    expect(safeReturnTo(null)).toBe("/settings");
  });
});

describe("token encryption", () => {
  it("round-trips and uses a fresh IV each time", () => {
    const a = encryptSecret("access-token-value", "key-1");
    const b = encryptSecret("access-token-value", "key-1");
    expect(a).not.toBe(b);
    expect(decryptSecret(a, "key-1")).toBe("access-token-value");
  });

  it("rejects a wrong key or tampered payload", () => {
    const payload = encryptSecret("secret", "key-1");
    expect(() => decryptSecret(payload, "key-2")).toThrow();
    const parts = payload.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decryptSecret(parts.join("."), "key-1")).toThrow();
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
