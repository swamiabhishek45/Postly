import "server-only";
import { cookies } from "next/headers";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { isSupabaseConfigured, linkedInEnv } from "@/lib/config";
import { createAdminClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/errors";

/**
 * Server-side storage for LinkedIn access tokens. Tokens never reach the browser.
 *  - Supabase mode: `linkedin_accounts` row (service-role only), token AES-GCM encrypted.
 *  - Local mode (no Supabase): an encrypted, httpOnly cookie.
 */

export interface LinkedInAccount {
  memberId: string;
  name: string;
  email: string | null;
  picture: string | null;
  scope: string;
  accessToken: string;
  expiresAt: Date;
}

const COOKIE = "cs_linkedin";

function key() {
  const { encryptionKey } = linkedInEnv();
  if (!encryptionKey) throw new ApiError(503, "NOT_CONFIGURED", "TOKEN_ENCRYPTION_KEY is not set.");
  return encryptionKey;
}

export async function getLinkedInAccount(userId: string | null): Promise<LinkedInAccount | null> {
  if (!linkedInEnv().encryptionKey) return null;

  if (isSupabaseConfigured()) {
    if (!userId) return null;
    const { data, error } = await createAdminClient()
      .from("linkedin_accounts")
      .select("linkedin_member_id, name, email, picture_url, scope, access_token_encrypted, expires_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new ApiError(503, "DATABASE_ERROR", "Couldn't load your LinkedIn connection.");
    if (!data) return null;
    try {
      return {
        memberId: data.linkedin_member_id,
        name: data.name ?? "LinkedIn member",
        email: data.email,
        picture: data.picture_url,
        scope: data.scope ?? "",
        accessToken: decryptSecret(data.access_token_encrypted, key()),
        expiresAt: new Date(data.expires_at),
      };
    } catch {
      // Key rotated or data corrupted: treat as disconnected.
      return null;
    }
  }

  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decryptSecret(raw, key())) as Omit<LinkedInAccount, "expiresAt"> & { expiresAt: string };
    return { ...parsed, expiresAt: new Date(parsed.expiresAt) };
  } catch {
    return null;
  }
}

export async function saveLinkedInAccount(userId: string | null, account: LinkedInAccount) {
  if (isSupabaseConfigured()) {
    if (!userId) throw new ApiError(401, "UNAUTHORIZED", "Sign in before connecting LinkedIn.");
    const { error } = await createAdminClient()
      .from("linkedin_accounts")
      .upsert(
        {
          user_id: userId,
          linkedin_member_id: account.memberId,
          name: account.name,
          email: account.email,
          picture_url: account.picture,
          scope: account.scope,
          access_token_encrypted: encryptSecret(account.accessToken, key()),
          expires_at: account.expiresAt.toISOString(),
        },
        { onConflict: "user_id" },
      );
    if (error) throw new ApiError(503, "DATABASE_ERROR", "Couldn't save your LinkedIn connection.");
    return;
  }

  (await cookies()).set(COOKIE, encryptSecret(JSON.stringify(account), key()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: account.expiresAt,
  });
}

export async function deleteLinkedInAccount(userId: string | null) {
  if (isSupabaseConfigured()) {
    if (!userId) return;
    const { error } = await createAdminClient().from("linkedin_accounts").delete().eq("user_id", userId);
    if (error) throw new ApiError(503, "DATABASE_ERROR", "Couldn't remove your LinkedIn connection.");
    return;
  }
  (await cookies()).delete(COOKIE);
}
