import "server-only";
import { linkedInEnv } from "@/lib/config";
import { ApiError } from "@/lib/api/errors";
import { toLinkedInCommentary } from "./commentary";
import { imageContent } from "./media";

export const LINKEDIN_SCOPES = ["openid", "profile", "email", "w_member_social"] as const;

const AUTHORIZE_URL = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const REVOKE_URL = "https://www.linkedin.com/oauth/v2/revoke";
const USERINFO_URL = "https://api.linkedin.com/v2/userinfo";
const POSTS_URL = "https://api.linkedin.com/rest/posts";
const IMAGES_URL = "https://api.linkedin.com/rest/images";

function requireEnv() {
  const env = linkedInEnv();
  if (!env.configured) {
    throw new ApiError(
      503,
      "NOT_CONFIGURED",
      `LinkedIn isn't configured. Missing: ${env.missing.join(", ")}.`,
    );
  }
  return env as typeof env & { clientId: string; clientSecret: string; redirectUri: string; encryptionKey: string };
}

export function buildAuthorizeUrl(state: string) {
  const env = requireEnv();
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", env.clientId);
  url.searchParams.set("redirect_uri", env.redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("scope", LINKEDIN_SCOPES.join(" "));
  return url.toString();
}

export interface LinkedInToken {
  accessToken: string;
  expiresAt: Date;
  scope: string;
}

export async function exchangeCodeForToken(code: string): Promise<LinkedInToken> {
  const env = requireEnv();
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: env.redirectUri,
      client_id: env.clientId,
      client_secret: env.clientSecret,
    }),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };
  if (!response.ok || !data.access_token) {
    throw new ApiError(
      502,
      "LINKEDIN_ERROR",
      data.error_description ?? "LinkedIn didn't return an access token. Please try connecting again.",
    );
  }
  return {
    accessToken: data.access_token,
    expiresAt: new Date(Date.now() + (data.expires_in ?? 60 * 24 * 3600) * 1000),
    scope: data.scope ?? "",
  };
}

export interface LinkedInMember {
  sub: string;
  name: string;
  email: string | null;
  picture: string | null;
}

export async function fetchMember(accessToken: string): Promise<LinkedInMember> {
  const response = await fetch(USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new ApiError(502, "LINKEDIN_ERROR", "Couldn't read your LinkedIn profile. Make sure the app has the OpenID Connect product enabled.");
  }
  const data = (await response.json()) as {
    sub: string;
    name?: string;
    given_name?: string;
    family_name?: string;
    email?: string;
    picture?: string;
  };
  return {
    sub: data.sub,
    name: data.name || [data.given_name, data.family_name].filter(Boolean).join(" ") || "LinkedIn member",
    email: data.email ?? null,
    picture: data.picture ?? null,
  };
}

/** Best-effort token revocation. Failures are ignored: the local copy is deleted regardless. */
export async function revokeToken(accessToken: string) {
  const env = linkedInEnv();
  if (!env.clientId || !env.clientSecret) return;
  try {
    await fetch(REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: accessToken, client_id: env.clientId, client_secret: env.clientSecret }),
      cache: "no-store",
    });
  } catch {
    // ignore
  }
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
    return new ApiError(401, "LINKEDIN_TOKEN_EXPIRED", "Your LinkedIn connection has expired. Reconnect LinkedIn to publish.");
  }
  if (response.status === 403) {
    return new ApiError(
      403,
      "LINKEDIN_PERMISSION",
      "LinkedIn denied permission to post. Make sure the 'Share on LinkedIn' product is enabled for your app and reconnect.",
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
 * Publish a post to the member's feed via the versioned Posts API.
 * Images are uploaded first (in parallel) and attached in the given order.
 */
export async function createPost(params: {
  accessToken: string;
  memberId: string;
  text: string;
  images?: ImageUpload[];
}): Promise<CreatedPost> {
  const env = requireEnv();
  const imageUrns = await Promise.all(
    (params.images ?? []).map((image) => uploadImage({ accessToken: params.accessToken, memberId: params.memberId, image })),
  );
  const content = imageContent(imageUrns);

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
