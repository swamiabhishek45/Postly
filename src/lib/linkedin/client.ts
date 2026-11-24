import "server-only";
import { linkedInEnv } from "@/lib/config";
import { ApiError } from "@/lib/api/errors";
import { toLinkedInCommentary } from "./commentary";

export const LINKEDIN_SCOPES = ["openid", "profile", "email", "w_member_social"] as const;

const AUTHORIZE_URL = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const REVOKE_URL = "https://www.linkedin.com/oauth/v2/revoke";
const USERINFO_URL = "https://api.linkedin.com/v2/userinfo";
const POSTS_URL = "https://api.linkedin.com/rest/posts";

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

/** Publish a text post to the member's feed via the versioned Posts API. */
export async function createTextPost(params: { accessToken: string; memberId: string; text: string }): Promise<CreatedPost> {
  const env = requireEnv();
  let response: Response;
  try {
    response = await fetch(POSTS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
        "LinkedIn-Version": env.apiVersion,
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify({
        author: `urn:li:person:${params.memberId}`,
        commentary: toLinkedInCommentary(params.text),
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(502, "NETWORK_ERROR", "Couldn't reach LinkedIn. Check your connection and try again.");
  }

  if (response.status === 201 || response.ok) {
    const urn = response.headers.get("x-restli-id") ?? response.headers.get("x-linkedin-id") ?? "";
    return { urn, url: urn ? `https://www.linkedin.com/feed/update/${urn}/` : "https://www.linkedin.com/feed/" };
  }

  const body = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
  const message = body.message ?? "";

  if (response.status === 401) {
    throw new ApiError(401, "LINKEDIN_TOKEN_EXPIRED", "Your LinkedIn connection has expired. Reconnect LinkedIn to publish.");
  }
  if (response.status === 403) {
    throw new ApiError(
      403,
      "LINKEDIN_PERMISSION",
      "LinkedIn denied permission to post. Make sure the 'Share on LinkedIn' product is enabled for your app and reconnect.",
    );
  }
  if (response.status === 426 || /version/i.test(message)) {
    throw new ApiError(502, "LINKEDIN_ERROR", `LinkedIn rejected API version ${env.apiVersion}. Set LINKEDIN_API_VERSION to a currently supported YYYYMM version.`);
  }
  if (response.status === 422 && /duplicate/i.test(message)) {
    throw new ApiError(409, "LINKEDIN_DUPLICATE", "LinkedIn says this post is a duplicate of one you've already published.");
  }
  if (response.status === 429) {
    throw new ApiError(429, "LINKEDIN_RATE_LIMITED", "LinkedIn's posting limit was reached. Try again later.");
  }
  throw new ApiError(502, "LINKEDIN_ERROR", message ? `LinkedIn error: ${message}` : `LinkedIn returned an error (${response.status}).`);
}
