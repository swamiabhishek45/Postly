import "server-only";
import { ApiError } from "@/lib/api/errors";
import { creditOrder } from "./ledger";
import { CREDIT_PACK } from "./plans";
import { orderNotes, type RazorpayOrder } from "./razorpay";

/**
 * Credits a paid Razorpay order to the user who created it, once.
 * The order is read back from Razorpay, so the amount and owner come from there, not from the browser.
 */
export async function creditPaidOrder(order: RazorpayOrder, expectedUserId?: string) {
  const notes = orderNotes(order);
  const userId = notes.userId;
  if (!userId || notes.pack !== CREDIT_PACK.id) {
    throw new ApiError(400, "PAYMENT_FAILED", "This payment isn't for a Postly credit pack.");
  }
  if (expectedUserId && userId !== expectedUserId) {
    throw new ApiError(403, "PAYMENT_FAILED", "This payment belongs to a different account.");
  }
  if (order.amount !== CREDIT_PACK.amount || order.currency !== CREDIT_PACK.currency) {
    throw new ApiError(400, "PAYMENT_FAILED", "The paid amount doesn't match the credit pack.");
  }
  return creditOrder(userId, order.id, CREDIT_PACK.credits);
}
