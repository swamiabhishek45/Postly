import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, linkedInEnv } from "@/lib/config";
import { buildAuthorizeUrl } from "@/lib/linkedin/client";
import { createOAuthState, safeReturnTo } from "@/lib/linkedin/oauth-state";
import { getCurrentUser } from "@/lib/supabase/server";

/** Starts LinkedIn OAuth: GET /api/auth/linkedin?returnTo=/settings */
export async function GET(request: NextRequest) {
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get("returnTo"));
  const back = (status: string) => {
    const url = new URL(returnTo, request.url);
    url.searchParams.set("linkedin", status);
    return NextResponse.redirect(url);
  };

  const env = linkedInEnv();
  if (!env.configured || !env.encryptionKey) return back("not_configured");

  if (isSupabaseConfigured() && !(await getCurrentUser())) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", returnTo);
    return NextResponse.redirect(login);
  }

  const state = await createOAuthState(returnTo, env.encryptionKey);
  return NextResponse.redirect(buildAuthorizeUrl(state));
}
