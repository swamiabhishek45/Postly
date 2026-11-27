import { NextResponse } from "next/server";
import { z } from "zod";
import { getRequestContext } from "@/lib/api/context";
import { ApiError } from "@/lib/api/errors";
import { clientKey, handler, parseBody } from "@/lib/api/server";
import { creditPaidOrder } from "@/lib/billing/orders";
import { capturePayment, fetchOrder, fetchPayment, isValidPaymentSignature } from "@/lib/billing/razorpay";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  orderId: z.string().trim().min(1).max(64),
  paymentId: z.string().trim().min(1).max(64),
  signature: z.string().trim().min(1).max(256),
});

/** Checkout's success callback: checks Razorpay's signature, then adds the credits. */
export const POST = handler(async (request: Request) => {
  const ctx = await getRequestContext();
  rateLimit(`billing-verify:${clientKey(request, ctx.userId)}`, { limit: 20, windowMs: 60_000 });
  const { orderId, paymentId, signature } = await parseBody(request, bodySchema);

  if (!isValidPaymentSignature(orderId, paymentId, signature)) {
    throw new ApiError(400, "PAYMENT_FAILED", "We couldn't verify this payment. If you were charged, it will be refunded automatically.");
  }

  let payment = await fetchPayment(paymentId);
  if (payment.order_id !== orderId) throw new ApiError(400, "PAYMENT_FAILED", "This payment doesn't match the order.");
  // Accounts set to manual capture leave payments "authorized"; capture so it isn't auto-refunded.
  if (payment.status === "authorized") payment = await capturePayment(payment);
  if (payment.status !== "captured") {
    throw new ApiError(402, "PAYMENT_FAILED", "The payment didn't go through. You haven't been charged.");
  }

  const { status } = await creditPaidOrder(await fetchOrder(orderId), ctx.userId);
  return NextResponse.json(status);
});
