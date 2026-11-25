import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { isLinkedInProvider, LINKEDIN_POST_SCOPE } from "./scopes";

/** The signed-in user's LinkedIn identity, as Clerk stored it when they signed in or connected LinkedIn. */
export interface LinkedInAccount {
  /** LinkedIn member id (OpenID `sub`), used in the post author URN. */
  memberId: string;
  name: string;
  email: string | null;
  picture: string | null;
  /** Null when Clerk holds no usable token. */
  accessToken: string | null;
  /** The token includes permission to post. */
  canPost: boolean;
}

export async function getLinkedInAccount(userId: string): Promise<LinkedInAccount | null> {
  const clerk = await clerkClient();
  const user = await clerk.users.getUser(userId);
  const external = user.externalAccounts.find((account) => isLinkedInProvider(account.provider));
  if (!external) return null;

  let accessToken: string | null = null;
  let scopes = external.approvedScopes.split(/[\s,]+/).filter(Boolean);
  try {
    const { data } = await clerk.users.getUserOauthAccessToken(userId, "linkedin_oidc");
    const token = data.find((t) => t.externalAccountId === external.id) ?? data[0];
    if (token?.token) {
      accessToken = token.token;
      if (token.scopes?.length) scopes = token.scopes;
    }
  } catch (error) {
    // No token stored (e.g. the connection was never completed): treat as not connected.
    console.warn("[linkedin] no OAuth token from Clerk", error instanceof Error ? error.message : error);
  }

  return {
    memberId: external.providerUserId,
    name: [external.firstName, external.lastName].filter(Boolean).join(" ") || user.fullName || "LinkedIn member",
    email: external.emailAddress || null,
    picture: external.imageUrl || null,
    accessToken,
    canPost: Boolean(accessToken) && scopes.includes(LINKEDIN_POST_SCOPE),
  };
}
