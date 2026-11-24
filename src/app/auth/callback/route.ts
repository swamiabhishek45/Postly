import { NextResponse, type NextRequest } from "next/server";
import { safeReturnTo } from "@/lib/linkedin/oauth-state";
import { createClient } from "@/lib/supabase/server";

/** Supabase email confirmation / magic link landing: exchanges the code for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeReturnTo(request.nextUrl.searchParams.get("next"), "/dashboard");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }

  const login = new URL("/login", request.url);
  login.searchParams.set("error", "That sign-in link is invalid or has expired. Please request a new one.");
  return NextResponse.redirect(login);
}
