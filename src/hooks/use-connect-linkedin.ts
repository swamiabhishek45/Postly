"use client";

import { useCallback, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { isLinkedInProvider, LINKEDIN_POST_SCOPE } from "@/lib/linkedin/scopes";

/**
 * Connects LinkedIn to the signed-in Clerk user, or re-authorizes it to get a fresh
 * token with permission to post. LinkedIn sends the user back to `returnTo?linkedin=returned`.
 */
export function useConnectLinkedIn() {
  const { user } = useUser();
  const [connecting, setConnecting] = useState(false);

  const connect = useCallback(
    async (returnTo: string) => {
      if (!user) throw new Error("Sign in before connecting LinkedIn.");
      setConnecting(true);
      try {
        const redirect = new URL(returnTo, window.location.origin);
        redirect.searchParams.set("linkedin", "returned");
        const params = { redirectUrl: redirect.toString(), additionalScopes: [LINKEDIN_POST_SCOPE] };

        const existing = user.externalAccounts.find((account) => isLinkedInProvider(account.provider));
        const account = existing
          ? await existing.reauthorize(params)
          : await user.createExternalAccount({ strategy: "oauth_linkedin_oidc", ...params });

        const next = account.verification?.externalVerificationRedirectURL;
        if (!next) throw new Error("LinkedIn didn't start the connection. Please try again.");
        window.location.href = next.toString();
      } catch (error) {
        setConnecting(false);
        throw error;
      }
    },
    [user],
  );

  return { connect, connecting };
}
