import { NextResponse } from "next/server";
import { getRequestContext } from "@/lib/api/context";
import { handler } from "@/lib/api/server";
import { linkedInEnv } from "@/lib/config";
import { getLinkedInAccount } from "@/lib/linkedin/account";
import type { LinkedInStatus } from "@/types";

export const GET = handler(async () => {
  const env = linkedInEnv();
  const { userId } = await getRequestContext();
  const account = env.configured ? await getLinkedInAccount(userId) : null;

  const status: LinkedInStatus = {
    configured: env.configured,
    missing: env.missing,
    connected: Boolean(account?.canPost),
    needsReconnect: Boolean(account) && !account?.canPost,
    profile: account ? { name: account.name, email: account.email, picture: account.picture } : null,
  };
  return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
});
