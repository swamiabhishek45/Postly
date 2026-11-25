import { ApiError } from "@/lib/api/errors";
import { getRequestContext } from "@/lib/api/context";
import { handler } from "@/lib/api/server";

/** Only profile-photo hosts, so this can't be used to fetch arbitrary URLs. */
const ALLOWED_HOSTS = new Set(["media.licdn.com", "img.clerk.com", "images.clerk.dev"]);
const MAX_BYTES = 3_000_000;

/**
 * Serves the user's profile photo from this origin. Carousel export draws slides
 * into images in the browser, which only works for same-origin (or CORS) images.
 */
export const GET = handler(async (request: Request) => {
  await getRequestContext(); // Signed-in users only.
  const raw = new URL(request.url).searchParams.get("url") ?? "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    throw new ApiError(400, "BAD_REQUEST", "Invalid image URL.");
  }
  if (target.protocol !== "https:" || !ALLOWED_HOSTS.has(target.hostname)) {
    throw new ApiError(400, "BAD_REQUEST", "This image host isn't allowed.");
  }

  let response: Response;
  try {
    response = await fetch(target, { signal: AbortSignal.timeout(8000), redirect: "error" });
  } catch {
    throw new ApiError(502, "NETWORK_ERROR", "Couldn't load the profile photo.");
  }
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !type.startsWith("image/")) throw new ApiError(502, "NETWORK_ERROR", "Couldn't load the profile photo.");
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) throw new ApiError(413, "BAD_REQUEST", "The profile photo is too large.");

  return new Response(bytes, {
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
});
