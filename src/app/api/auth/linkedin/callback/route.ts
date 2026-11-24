import { NextResponse, type NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { isSupabaseConfigured, linkedInEnv } from "@/lib/config";
import { exchangeCodeForToken, fetchMember } from "@/lib/linkedin/client";
import { consumeOAuthState } from "@/lib/linkedin/oauth-state";
import { saveLinkedInAccount } from "@/lib/linkedin/token-store";
import { getCurrentUser } from "@/lib/supabase/server";

/** LinkedIn redirects here with ?code&state, or ?error&error_description. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const env = linkedInEnv();

  const redirect = (path: string, status: string, reason?: string) => {
    const url = new URL(path, request.url);
    url.searchParams.set("linkedin", status);
    if (reason) url.searchParams.set("reason", reason.slice(0, 200));
    return NextResponse.redirect(url);
  };

  if (!env.configured || !env.encryptionKey) return redirect("/settings", "not_configured");

  const saved = await consumeOAuthState(env.encryptionKey);
  const returnTo = saved?.returnTo ?? "/settings";

  if (!saved || saved.state !== params.get("state")) {
    return redirect(returnTo, "error", "The sign-in link expired or was tampered with. Please try again.");
  }

  const oauthError = params.get("error");
  if (oauthError) {
    const cancelled = oauthError === "user_cancelled_login" || oauthError === "user_cancelled_authorize";
    return redirect(returnTo, cancelled ? "cancelled" : "error", params.get("error_description") ?? oauthError);
  }

  const code = params.get("code");
  if (!code) return redirect(returnTo, "error", "LinkedIn didn't return an authorization code.");

  try {
    const user = isSupabaseConfigured() ? await getCurrentUser() : null;
    if (isSupabaseConfigured() && !user) return redirect("/login", "error", "Please sign in again.");

    const token = await exchangeCodeForToken(code);
    const member = await fetchMember(token.accessToken);
    await saveLinkedInAccount(user?.id ?? null, {
      memberId: member.sub,
      name: member.name,
      email: member.email,
      picture: member.picture,
      scope: token.scope,
      accessToken: token.accessToken,
      expiresAt: token.expiresAt,
    });
    return redirect(returnTo, "connected");
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Couldn't complete the LinkedIn connection.";
    console.error("[linkedin] callback failed", error);
    return redirect(returnTo, "error", message);
  }
}
