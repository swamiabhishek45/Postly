import { NextResponse } from "next/server";
import { getRequestContext } from "@/lib/api/context";
import { handler } from "@/lib/api/server";
import { revokeToken } from "@/lib/linkedin/client";
import { deleteLinkedInAccount, getLinkedInAccount } from "@/lib/linkedin/token-store";

export const POST = handler(async () => {
  const { userId } = await getRequestContext();
  const account = await getLinkedInAccount(userId);
  if (account) await revokeToken(account.accessToken);
  await deleteLinkedInAccount(userId);
  return NextResponse.json({ ok: true });
});
