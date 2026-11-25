import "server-only";
import { linkedInEnv } from "@/lib/config";
import { ApiError } from "@/lib/api/errors";
import { toLinkedInCommentary } from "./commentary";
import { documentContent, imageContent } from "./media";

const POSTS_URL = "https://api.linkedin.com/rest/posts";
const IMAGES_URL = "https://api.linkedin.com/rest/images";
const DOCUMENTS_URL = "https://api.linkedin.com/rest/documents";

function requireEnv() {
  const env = linkedInEnv();
  if (!env.configured) {
    throw new ApiError(503, "NOT_CONFIGURED", `LinkedIn isn't configured. Missing: ${env.missing.join(", ")}.`);
  }
  return env;
}

export interface CreatedPost {
  urn: string;
  url: string;
}

function restHeaders(accessToken: string, apiVersion: string) {
  return {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    "LinkedIn-Version": apiVersion,
    "X-Restli-Protocol-Version": "2.0.0",
  };
}

/** Map a failed LinkedIn REST response to a user-facing ApiError. */
async function linkedInFailure(response: Response, apiVersion: string): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
  const message = body.message ?? "";

  if (response.status === 401) {
    return new ApiError(401, "LINKEDIN_TOKEN_EXPIRED", "LinkedIn didn't accept your sign-in token. Reconnect LinkedIn to publish.");
  }
  if (response.status === 403) {
    return new ApiError(
      403,
      "LINKEDIN_PERMISSION",
      "LinkedIn denied permission to post. Make sure the 'Share on LinkedIn' product is enabled for your LinkedIn app, then reconnect LinkedIn.",
    );
  }
  if (response.status === 426 || /version/i.test(message)) {
    return new ApiError(502, "LINKEDIN_ERROR", `LinkedIn rejected API version ${apiVersion}. Set LINKEDIN_API_VERSION to a currently supported YYYYMM version.`);
  }
  if (response.status === 422 && /duplicate/i.test(message)) {
    return new ApiError(409, "LINKEDIN_DUPLICATE", "LinkedIn says this post is a duplicate of one you've already published.");
  }
  if (response.status === 429) {
    return new ApiError(429, "LINKEDIN_RATE_LIMITED", "LinkedIn's posting limit was reached. Try again later.");
  }
  return new ApiError(502, "LINKEDIN_ERROR", message ? `LinkedIn error: ${message}` : `LinkedIn returned an error (${response.status}).`);
}

async function linkedInFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, cache: "no-store" });
  } catch {
    throw new ApiError(502, "NETWORK_ERROR", "Couldn't reach LinkedIn. Check your connection and try again.");
  }
}

export interface ImageUpload {
  bytes: Uint8Array;
  contentType: string;
}

/**
 * Upload one image via the Images API and return its `urn:li:image:…`.
 * Two steps: register the upload (gets a one-time URL), then PUT the bytes.
 */
export async function uploadImage(params: { accessToken: string; memberId: string; image: ImageUpload }): Promise<string> {
  const env = requireEnv();
  const init = await linkedInFetch(`${IMAGES_URL}?action=initializeUpload`, {
    method: "POST",
    headers: restHeaders(params.accessToken, env.apiVersion),
    body: JSON.stringify({ initializeUploadRequest: { owner: `urn:li:person:${params.memberId}` } }),
  });
  if (!init.ok) throw await linkedInFailure(init, env.apiVersion);

  const { value } = (await init.json().catch(() => ({}))) as { value?: { uploadUrl?: string; image?: string } };
  if (!value?.uploadUrl || !value.image) {
    throw new ApiError(502, "LINKEDIN_ERROR", "LinkedIn didn't return an image upload URL.");
  }

  const upload = await linkedInFetch(value.uploadUrl, {
    method: "PUT",
    headers: { Authorization: `Bearer ${params.accessToken}`, "Content-Type": params.image.contentType },
    body: params.image.bytes as BodyInit,
  });
  if (!upload.ok) {
    if (upload.status === 401 || upload.status === 403) throw await linkedInFailure(upload, env.apiVersion);
    throw new ApiError(502, "LINKEDIN_ERROR", `LinkedIn couldn't store one of your photos (${upload.status}).`);
  }
  return value.image;
}

/**
 * Upload a PDF via the Documents API and return its `urn:li:document:…`.
 * Same two steps as images: register the upload, then PUT the bytes.
 */
export async function uploadDocument(params: { accessToken: string; memberId: string; bytes: Uint8Array }): Promise<string> {
  const env = requireEnv();
  const init = await linkedInFetch(`${DOCUMENTS_URL}?action=initializeUpload`, {
    method: "POST",
    headers: restHeaders(params.accessToken, env.apiVersion),
    body: JSON.stringify({ initializeUploadRequest: { owner: `urn:li:person:${params.memberId}` } }),
  });
  if (!init.ok) throw await linkedInFailure(init, env.apiVersion);

  const { value } = (await init.json().catch(() => ({}))) as { value?: { uploadUrl?: string; document?: string } };
  if (!value?.uploadUrl || !value.document) {
    throw new ApiError(502, "LINKEDIN_ERROR", "LinkedIn didn't return a document upload URL.");
  }

  const upload = await linkedInFetch(value.uploadUrl, {
    method: "PUT",
    headers: { Authorization: `Bearer ${params.accessToken}`, "Content-Type": "application/pdf" },
    body: params.bytes as BodyInit,
  });
  if (!upload.ok) {
    if (upload.status === 401 || upload.status === 403) throw await linkedInFailure(upload, env.apiVersion);
    throw new ApiError(502, "LINKEDIN_ERROR", `LinkedIn couldn't store your carousel (${upload.status}).`);
  }
  return value.document;
}

/**
 * Publish a post to the member's feed via the versioned Posts API.
 * Images are uploaded first (in parallel) and attached in the given order.
 */
export async function createPost(params: {
  accessToken: string;
  memberId: string;
  text: string;
  images?: ImageUpload[];
  /** A PDF carousel. A post carries either a document or images, not both. */
  document?: { bytes: Uint8Array; title: string };
}): Promise<CreatedPost> {
  const env = requireEnv();
  let content: ReturnType<typeof imageContent> | ReturnType<typeof documentContent>;
  if (params.document) {
    const urn = await uploadDocument({ accessToken: params.accessToken, memberId: params.memberId, bytes: params.document.bytes });
    content = documentContent(urn, params.document.title);
  } else {
    const imageUrns = await Promise.all(
      (params.images ?? []).map((image) => uploadImage({ accessToken: params.accessToken, memberId: params.memberId, image })),
    );
    content = imageContent(imageUrns);
  }

  const response = await linkedInFetch(POSTS_URL, {
    method: "POST",
    headers: restHeaders(params.accessToken, env.apiVersion),
    body: JSON.stringify({
      author: `urn:li:person:${params.memberId}`,
      commentary: toLinkedInCommentary(params.text),
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      ...(content ? { content } : {}),
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }),
  });

  if (response.ok) {
    const urn = response.headers.get("x-restli-id") ?? response.headers.get("x-linkedin-id") ?? "";
    return { urn, url: urn ? `https://www.linkedin.com/feed/update/${urn}/` : "https://www.linkedin.com/feed/" };
  }
  throw await linkedInFailure(response, env.apiVersion);
}
