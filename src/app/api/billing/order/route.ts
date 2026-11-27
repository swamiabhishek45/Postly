import { NextResponse } from "next/server";
import { getRequestContext } from "@/lib/api/context";
import { clientKey, handler } from "@/lib/api/server";
import { CREDIT_PACK } from "@/lib/billing/plans";
import { createOrder } from "@/lib/billing/razorpay";
import { razorpayEnv } from "@/lib/config";
import { rateLimit } from "@/lib/rate-limit";

/** Starts buying the credit pack: creates a Razorpay order the browser's Checkout then pays. */
export const POST = handler(async (request: Request) => {
  const ctx = await getRequestContext();
  rateLimit(`billing-order:${clientKey(request, ctx.userId)}`, { limit: 10, windowMs: 60_000 });
  const order = await createOrder({
    amount: CREDIT_PACK.amount,
    currency: CREDIT_PACK.currency,
    // Razorpay caps receipts at 40 characters.
    receipt: `postly_${Date.now().toString(36)}`,
    // Read back when crediting, so the owner and pack come from Razorpay rather than the browser.
    notes: { userId: ctx.userId, pack: CREDIT_PACK.id },
  });
  return NextResponse.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: razorpayEnv().keyId,
    credits: CREDIT_PACK.credits,
  });
});
