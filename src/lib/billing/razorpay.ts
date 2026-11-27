import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "@/lib/api/errors";
import { razorpayEnv } from "@/lib/config";

const API = "https://api.razorpay.com/v1";

export interface RazorpayOrder {
  id: string;
  amount: number;
  amount_paid: number;
  currency: string;
  receipt: string | null;
  status: "created" | "attempted" | "paid";
  notes: Record<string, string> | [];
}

function credentials() {
  const env = razorpayEnv();
  if (!env.configured) {
    throw new ApiError(503, "NOT_CONFIGURED", `Payments aren't set up on this server. Missing: ${env.missing.join(", ")}.`);
  }
  return { keyId: env.keyId!, keySecret: env.keySecret! };
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { keyId, keySecret } = credentials();
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
      cache: "no-store",
    });
  } catch (error) {
    console.error("[razorpay] network error", error);
    throw new ApiError(502, "PAYMENT_FAILED", "Couldn't reach the payment provider. Please try again.");
  }
  const body = (await response.json().catch(() => null)) as (T & { error?: { description?: string } }) | null;
  if (!response.ok || !body) {
    // Razorpay's description is safe to log, but the user gets a plain message.
    console.error("[razorpay]", response.status, body?.error?.description ?? "no body");
    throw new ApiError(502, "PAYMENT_FAILED", "The payment provider returned an error. Please try again.");
  }
  return body;
}

export function createOrder(input: { amount: number; currency: string; receipt: string; notes: Record<string, string> }) {
  return call<RazorpayOrder>("/orders", { method: "POST", body: JSON.stringify(input) });
}

export function fetchOrder(orderId: string) {
  return call<RazorpayOrder>(`/orders/${encodeURIComponent(orderId)}`);
}

export function orderNotes(order: RazorpayOrder): Record<string, string> {
  return Array.isArray(order.notes) ? {} : order.notes;
}

function hmacMatches(payload: string, secret: string, signature: string): boolean {
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Checkout's success callback signs `order_id|payment_id` with the key secret. */
export function isValidPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  return hmacMatches(`${orderId}|${paymentId}`, credentials().keySecret, signature);
}

/** Webhooks sign the raw request body with the webhook secret. False when no webhook secret is set. */
export function isValidWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = razorpayEnv().webhookSecret;
  return Boolean(secret) && hmacMatches(rawBody, secret!, signature);
}

export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
}

export function fetchPayment(paymentId: string) {
  return call<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`);
}

/** Needed only when the Razorpay account doesn't capture payments automatically. */
export function capturePayment(payment: RazorpayPayment) {
  return call<RazorpayPayment>(`/payments/${encodeURIComponent(payment.id)}/capture`, {
    method: "POST",
    body: JSON.stringify({ amount: payment.amount, currency: payment.currency }),
  });
}
