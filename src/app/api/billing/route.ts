import { NextResponse } from "next/server";
import { getRequestContext } from "@/lib/api/context";
import { handler } from "@/lib/api/server";
import { getBillingStatus } from "@/lib/billing/ledger";

/** The signed-in user's free allowance and credit balance. */
export const GET = handler(async () => {
  const ctx = await getRequestContext();
  return NextResponse.json(await getBillingStatus(ctx.userId));
});
