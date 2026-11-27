import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { ApiError } from "@/lib/api/errors";
import { razorpayEnv } from "@/lib/config";
import { CREDIT_COST, CREDIT_PACK, FREE_CAROUSELS, FREE_POSTS, type BillingStatus, type UsageKind } from "./plans";

/**
 * Each user's usage and credit balance, kept in Clerk's private metadata (server-only,
 * never sent to the browser). That works with or without Supabase and needs no migration.
 */
interface BillingRecord {
  freePostsUsed: number;
  freeCarouselsUsed: number;
  credits: number;
  /** Razorpay orders already credited, so a payment is never counted twice. */
  orders: string[];
}

/** What one use cost, so a failed generation can be given back exactly. */
export interface Charge {
  kind: UsageKind;
  from: "free" | "credits";
  amount: number;
}

const EMPTY: BillingRecord = { freePostsUsed: 0, freeCarouselsUsed: 0, credits: 0, orders: [] };
/** Enough history to catch a webhook and a browser callback for the same order. */
const KEEP_ORDERS = 200;

function toInt(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function parse(raw: unknown): BillingRecord {
  if (!raw || typeof raw !== "object") return { ...EMPTY, orders: [] };
  const r = raw as Partial<BillingRecord>;
  return {
    freePostsUsed: toInt(r.freePostsUsed),
    freeCarouselsUsed: toInt(r.freeCarouselsUsed),
    credits: toInt(r.credits),
    orders: Array.isArray(r.orders) ? r.orders.filter((o): o is string => typeof o === "string") : [],
  };
}

async function read(userId: string): Promise<BillingRecord> {
  const clerk = await clerkClient();
  const user = await clerk.users.getUser(userId);
  return parse((user.privateMetadata as { billing?: unknown }).billing);
}

async function write(userId: string, record: BillingRecord) {
  const clerk = await clerkClient();
  await clerk.users.updateUserMetadata(userId, { privateMetadata: { billing: record } });
}

/**
 * Clerk metadata has no atomic update, so changes for one user run one at a time.
 * This holds within one server process; across several instances two requests at the
 * exact same moment could still race (see README).
 */
const queues = new Map<string, Promise<unknown>>();
function exclusive<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const previous = queues.get(userId) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(fn);
  const tail = run.catch(() => undefined);
  queues.set(userId, tail);
  void tail.then(() => {
    if (queues.get(userId) === tail) queues.delete(userId);
  });
  return run;
}

function toStatus(record: BillingRecord): BillingStatus {
  return {
    freePostsLeft: Math.max(0, FREE_POSTS - record.freePostsUsed),
    freeCarouselsLeft: Math.max(0, FREE_CAROUSELS - record.freeCarouselsUsed),
    credits: record.credits,
    configured: razorpayEnv().configured,
  };
}

export async function getBillingStatus(userId: string): Promise<BillingStatus> {
  return toStatus(await read(userId));
}

/** Takes one use from the free allowance, else from credits; refuses with 402 when neither covers it. */
export function spend(userId: string, kind: UsageKind): Promise<Charge> {
  return exclusive(userId, async () => {
    const record = await read(userId);
    const freeKey = kind === "post" ? "freePostsUsed" : "freeCarouselsUsed";
    const freeTotal = kind === "post" ? FREE_POSTS : FREE_CAROUSELS;
    let charge: Charge;
    if (record[freeKey] < freeTotal) {
      record[freeKey] += 1;
      charge = { kind, from: "free", amount: 1 };
    } else if (record.credits >= CREDIT_COST[kind]) {
      record.credits -= CREDIT_COST[kind];
      charge = { kind, from: "credits", amount: CREDIT_COST[kind] };
    } else {
      const noun = kind === "post" ? `your ${FREE_POSTS} free posts` : `your ${FREE_CAROUSELS} free carousels`;
      throw new ApiError(402, "PAYMENT_REQUIRED", `You've used ${noun}. Buy ${CREDIT_PACK.credits} credits for ${CREDIT_PACK.price} to keep going.`, {
        kind,
      });
    }
    await write(userId, record);
    return charge;
  });
}

/** Gives a charge back after the work it paid for failed. */
export function refund(userId: string, charge: Charge): Promise<void> {
  return exclusive(userId, async () => {
    const record = await read(userId);
    if (charge.from === "credits") record.credits += charge.amount;
    else if (charge.kind === "post") record.freePostsUsed = Math.max(0, record.freePostsUsed - 1);
    else record.freeCarouselsUsed = Math.max(0, record.freeCarouselsUsed - 1);
    await write(userId, record);
  });
}

/** Runs paid work: charges first, refunds if it throws. */
export async function withCharge<T>(userId: string, kind: UsageKind, work: () => Promise<T>): Promise<T> {
  const charge = await spend(userId, kind);
  try {
    return await work();
  } catch (error) {
    await refund(userId, charge).catch((refundError) => console.error("[billing] refund failed", refundError));
    throw error;
  }
}

/** Adds a paid order's credits once. Returns false when this order was already credited. */
export function creditOrder(userId: string, orderId: string, credits: number): Promise<{ credited: boolean; status: BillingStatus }> {
  return exclusive(userId, async () => {
    const record = await read(userId);
    if (record.orders.includes(orderId)) return { credited: false, status: toStatus(record) };
    record.credits += credits;
    record.orders = [...record.orders, orderId].slice(-KEEP_ORDERS);
    await write(userId, record);
    return { credited: true, status: toStatus(record) };
  });
}
