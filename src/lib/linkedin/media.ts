/** Image formats the LinkedIn Images API accepts (WebP is not one of them). */
export const LINKEDIN_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif"] as const;

const DATA_URL = /^data:(image\/(?:jpeg|png|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

/** Decode a base64 image data URL into bytes LinkedIn can ingest. Returns null if it isn't one. */
export function decodeImageDataUrl(dataUrl: string): { bytes: Uint8Array; contentType: string } | null {
  const match = DATA_URL.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length === 0) return null;
  return { bytes: new Uint8Array(bytes), contentType: match[1] };
}

/** The Posts API `content` field for 0, 1, or 2+ uploaded image URNs. */
export function imageContent(imageUrns: string[]) {
  if (imageUrns.length === 0) return undefined;
  if (imageUrns.length === 1) return { media: { id: imageUrns[0] } };
  return { multiImage: { images: imageUrns.map((id) => ({ id })) } };
}

const PDF_DATA_URL = /^data:application\/pdf;base64,([A-Za-z0-9+/]+={0,2})$/;

/** Decode a base64 PDF data URL (a carousel). Returns null unless it really is a PDF. */
export function decodePdfDataUrl(dataUrl: string): Uint8Array | null {
  const match = PDF_DATA_URL.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[1], "base64");
  // Every PDF starts with "%PDF-".
  if (bytes.length < 5 || bytes.subarray(0, 5).toString("latin1") !== "%PDF-") return null;
  return new Uint8Array(bytes);
}

/** The Posts API `content` field for an uploaded document, which LinkedIn shows as a swipeable carousel. */
export function documentContent(documentUrn: string, title: string) {
  return { media: { id: documentUrn, title: title.trim().slice(0, 200) || "Carousel" } };
}
