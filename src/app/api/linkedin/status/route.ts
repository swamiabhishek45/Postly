import { NextResponse } from "next/server";
import { getRequestContext } from "@/lib/api/context";
import { handler } from "@/lib/api/server";
import { linkedInEnv } from "@/lib/config";
import { getLinkedInAccount } from "@/lib/linkedin/token-store";
import type { LinkedInStatus } from "@/types";

export const GET = handler(async () => {
  const env = linkedInEnv();
  const { userId } = await getRequestContext();
  const account = env.configured ? await getLinkedInAccount(userId) : null;
  const expired = account ? account.expiresAt.getTime() <= Date.now() : false;

  const status: LinkedInStatus = {
    configured: env.configured,
    missing: env.missing,
    connected: Boolean(account) && !expired,
    expired,
    profile: account ? { name: account.name, email: account.email, picture: account.picture } : null,
    expiresAt: account?.expiresAt.toISOString() ?? null,
  };
  return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
});
