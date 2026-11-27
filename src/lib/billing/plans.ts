/**
 * The pricing plan, shared by the landing page, the paywall and the server.
 * Every account gets a free allowance; after that, posts and carousels are paid for with credits.
 */

/** Free post generations (each Generate or Regenerate makes three drafts and counts as one). */
export const FREE_POSTS = 3;
/** Free AI carousels (each "Write slides with AI" or "Rewrite with AI" counts as one). */
export const FREE_CAROUSELS = 2;

export const CREDIT_COST = { post: 1, carousel: 2 } as const;

export type UsageKind = keyof typeof CREDIT_COST;

/** The one credit pack on sale. Amount is in paise, as Razorpay expects. */
export const CREDIT_PACK = {
  id: "credits-50",
  credits: 50,
  amount: 6900,
  currency: "INR",
  price: "₹69",
} as const;

/** What the client is told about a user's balance. */
export interface BillingStatus {
  freePostsLeft: number;
  freeCarouselsLeft: number;
  credits: number;
  /** Razorpay keys are set, so credits can be bought. */
  configured: boolean;
}

/** Whether one more post or carousel is covered, by the free allowance or by credits. */
export function canAfford(status: BillingStatus, kind: UsageKind): boolean {
  const freeLeft = kind === "post" ? status.freePostsLeft : status.freeCarouselsLeft;
  return freeLeft > 0 || status.credits >= CREDIT_COST[kind];
}

/** "2 of 3 free posts left", "48 credits left", … for one kind of use. */
export function allowanceLabel(status: BillingStatus, kind: UsageKind): string {
  const freeLeft = kind === "post" ? status.freePostsLeft : status.freeCarouselsLeft;
  const freeTotal: number = kind === "post" ? FREE_POSTS : FREE_CAROUSELS;
  const noun = kind === "post" ? "post" : "carousel";
  if (freeLeft > 0) return `${freeLeft} of ${freeTotal} free ${noun}${freeTotal === 1 ? "" : "s"} left`;
  if (status.credits > 0) return `${status.credits} credit${status.credits === 1 ? "" : "s"} left · ${CREDIT_COST[kind]} per ${noun}`;
  return `No free ${noun}s left`;
}
