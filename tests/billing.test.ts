import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Clerk's private metadata, in memory.
const metadata = new Map<string, Record<string, unknown>>();
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({
    users: {
      getUser: async (id: string) => ({ privateMetadata: metadata.get(id) ?? {} }),
      updateUserMetadata: async (id: string, { privateMetadata }: { privateMetadata: Record<string, unknown> }) => {
        metadata.set(id, { ...(metadata.get(id) ?? {}), ...privateMetadata });
      },
    },
  }),
}));

const { creditOrder, getBillingStatus, spend, withCharge } = await import("@/lib/billing/ledger");
const { creditPaidOrder } = await import("@/lib/billing/orders");
const { isValidPaymentSignature, isValidWebhookSignature } = await import("@/lib/billing/razorpay");
const { allowanceLabel, canAfford, CREDIT_PACK, FREE_CAROUSELS, FREE_POSTS } = await import("@/lib/billing/plans");

beforeEach(() => {
  metadata.clear();
  process.env.RAZORPAY_KEY_ID = "rzp_test_example";
  process.env.RAZORPAY_KEY_SECRET = "test-secret";
  process.env.RAZORPAY_WEBHOOK_SECRET = "hook-secret";
});

describe("usage and credits", () => {
  it("uses the free posts first, then refuses with 402", async () => {
    for (let i = 0; i < FREE_POSTS; i++) expect((await spend("u1", "post")).from).toBe("free");
    await expect(spend("u1", "post")).rejects.toMatchObject({ status: 402, code: "PAYMENT_REQUIRED" });
    const status = await getBillingStatus("u1");
    expect(status.freePostsLeft).toBe(0);
    expect(status.freeCarouselsLeft).toBe(FREE_CAROUSELS);
  });

  it("charges credits after the free allowance: 1 per post, 2 per carousel", async () => {
    for (let i = 0; i < FREE_POSTS; i++) await spend("u2", "post");
    for (let i = 0; i < FREE_CAROUSELS; i++) await spend("u2", "carousel");
    await creditOrder("u2", "order_1", 3);
    expect(await spend("u2", "carousel")).toEqual({ kind: "carousel", from: "credits", amount: 2 });
    expect(await spend("u2", "post")).toEqual({ kind: "post", from: "credits", amount: 1 });
    expect((await getBillingStatus("u2")).credits).toBe(0);
    await expect(spend("u2", "post")).rejects.toMatchObject({ status: 402 });
  });

  it("refunds the charge when the generation fails", async () => {
    await expect(withCharge("u3", "post", async () => Promise.reject(new Error("AI down")))).rejects.toThrow("AI down");
    expect((await getBillingStatus("u3")).freePostsLeft).toBe(FREE_POSTS);
  });

  it("credits an order only once", async () => {
    expect((await creditOrder("u4", "order_x", 50)).credited).toBe(true);
    expect((await creditOrder("u4", "order_x", 50)).credited).toBe(false);
    expect((await getBillingStatus("u4")).credits).toBe(50);
  });

  it("serializes concurrent spends so free uses aren't double-counted", async () => {
    const results = await Promise.allSettled(Array.from({ length: FREE_POSTS + 2 }, () => spend("u5", "post")));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(FREE_POSTS);
  });
});

describe("crediting a Razorpay order", () => {
  const order = (overrides: Record<string, unknown> = {}) => ({
    id: "order_abc",
    amount: CREDIT_PACK.amount,
    amount_paid: CREDIT_PACK.amount,
    currency: "INR",
    receipt: null,
    status: "paid" as const,
    notes: { userId: "u6", pack: CREDIT_PACK.id },
    ...overrides,
  });

  it("adds the pack's credits to the order's owner", async () => {
    await creditPaidOrder(order());
    expect((await getBillingStatus("u6")).credits).toBe(CREDIT_PACK.credits);
  });

  it("refuses another user's order, a wrong amount, or a foreign order", async () => {
    await expect(creditPaidOrder(order(), "someone-else")).rejects.toMatchObject({ status: 403 });
    await expect(creditPaidOrder(order({ amount: 100 }))).rejects.toMatchObject({ code: "PAYMENT_FAILED" });
    await expect(creditPaidOrder(order({ notes: [] }))).rejects.toMatchObject({ code: "PAYMENT_FAILED" });
    expect((await getBillingStatus("u6")).credits).toBe(0);
  });
});

describe("Razorpay signatures", () => {
  it("accepts Checkout's signature of order_id|payment_id and rejects tampering", () => {
    const signature = createHmac("sha256", "test-secret").update("order_1|pay_1").digest("hex");
    expect(isValidPaymentSignature("order_1", "pay_1", signature)).toBe(true);
    expect(isValidPaymentSignature("order_1", "pay_2", signature)).toBe(false);
    expect(isValidPaymentSignature("order_1", "pay_1", "short")).toBe(false);
  });

  it("checks webhook bodies against the webhook secret", () => {
    const body = JSON.stringify({ event: "order.paid" });
    const signature = createHmac("sha256", "hook-secret").update(body).digest("hex");
    expect(isValidWebhookSignature(body, signature)).toBe(true);
    expect(isValidWebhookSignature(`${body} `, signature)).toBe(false);
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    expect(isValidWebhookSignature(body, signature)).toBe(false);
  });
});

describe("plan labels", () => {
  it("describes what's left", () => {
    const base = { freePostsLeft: 2, freeCarouselsLeft: 0, credits: 1, configured: true };
    expect(allowanceLabel(base, "post")).toBe(`2 of ${FREE_POSTS} free posts left`);
    expect(canAfford(base, "carousel")).toBe(false);
    expect(allowanceLabel({ ...base, credits: 5 }, "carousel")).toBe("5 credits left · 2 per carousel");
  });
});
