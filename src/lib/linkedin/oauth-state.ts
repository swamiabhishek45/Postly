import "server-only";
import { cookies } from "next/headers";
import { decryptSecret, encryptSecret, randomToken } from "@/lib/crypto";

/** CSRF protection for the OAuth round trip: a random state kept in an encrypted, short-lived cookie. */

const COOKIE = "cs_linkedin_oauth";

/** Only allow same-origin relative paths as post-login destinations. */
export function safeReturnTo(value: string | null | undefined, fallback = "/settings") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}

export async function createOAuthState(returnTo: string, secret: string) {
  const state = randomToken();
  (await cookies()).set(COOKIE, encryptSecret(JSON.stringify({ state, returnTo }), secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/linkedin",
    maxAge: 600,
  });
  return state;
}

export async function consumeOAuthState(secret: string): Promise<{ state: string; returnTo: string } | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  store.set(COOKIE, "", { path: "/api/auth/linkedin", maxAge: 0 });
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decryptSecret(raw, secret)) as { state: string; returnTo: string };
    return { state: parsed.state, returnTo: safeReturnTo(parsed.returnTo) };
  } catch {
    return null;
  }
}
