/** OAuth scope that lets the app post on the member's behalf (LinkedIn "Share on LinkedIn" product). */
export const LINKEDIN_POST_SCOPE = "w_member_social";

/** Clerk names the LinkedIn OpenID Connect provider `linkedin_oidc` (`oauth_linkedin_oidc` in some APIs). */
export function isLinkedInProvider(provider: string) {
  return provider === "linkedin_oidc" || provider === "oauth_linkedin_oidc";
}
