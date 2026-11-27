import { NextResponse } from "next/server";
import { connection } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { creditPaidOrder } from "@/lib/billing/orders";
import { fetchOrder, isValidWebhookSignature, type RazorpayOrder } from "@/lib/billing/razorpay";

/**
 * Razorpay → "order.paid" / "payment.captured". Credits a pack even if the buyer closed the tab
 * before the browser's verify call finished. Crediting is per order, so it never doubles up.
 * Set this URL and RAZORPAY_WEBHOOK_SECRET in Razorpay → Settings → Webhooks.
 */
export async function POST(request: Request) {
  await connection();
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!isValidWebhookSignature(raw, signature)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  let event: {
    event?: string;
    payload?: { order?: { entity?: RazorpayOrder }; payment?: { entity?: { order_id?: string | null } } };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  try {
    let order: RazorpayOrder | null = null;
    if (event.event === "order.paid") order = event.payload?.order?.entity ?? null;
    else if (event.event === "payment.captured" && event.payload?.payment?.entity?.order_id) {
      order = await fetchOrder(event.payload.payment.entity.order_id);
    }
    if (order) await creditPaidOrder(order);
  } catch (error) {
    // Not one of our packs (or not this user's): retrying won't change that, so acknowledge it.
    if (error instanceof ApiError && error.code === "PAYMENT_FAILED" && error.status < 500) {
      console.warn("[billing] webhook ignored:", error.message);
      return NextResponse.json({ ok: true, ignored: true });
    }
    // A non-2xx makes Razorpay retry, which is right for a temporary failure.
    console.error("[billing] webhook failed", error);
    return NextResponse.json({ error: "could not process" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
