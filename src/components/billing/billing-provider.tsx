"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApp } from "@/components/providers/app-provider";
import { celebrate } from "@/components/shared/celebration";
import { apiFetch, errorMessage } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import {
  allowanceLabel,
  canAfford,
  CREDIT_COST,
  CREDIT_PACK,
  FREE_CAROUSELS,
  FREE_POSTS,
  type BillingStatus,
  type UsageKind,
} from "@/lib/billing/plans";

interface BillingContextValue {
  /** Null until the first fetch returns. */
  status: BillingStatus | null;
  refresh: () => Promise<void>;
  /**
   * Call before paid work. True when the allowance covers it; otherwise opens the paywall and
   * returns false. The server still has the final say (it answers 402 PAYMENT_REQUIRED).
   */
  ensure: (kind: UsageKind) => boolean;
  /** For a request that failed: opens the paywall when the server said "out of credits". Returns whether it did. */
  handlePaymentError: (error: unknown, kind: UsageKind) => boolean;
  openPaywall: (kind?: UsageKind) => void;
}

const BillingContext = createContext<BillingContextValue | null>(null);

/** The balance, or null if it couldn't be read (the last known one stays; the server still enforces it). */
function fetchStatus(): Promise<BillingStatus | null> {
  return apiFetch<BillingStatus>("/api/billing", { cache: "no-store" }).catch(() => null);
}

export function useBilling() {
  const value = useContext(BillingContext);
  if (!value) throw new Error("useBilling must be used inside <BillingProvider>");
  return value;
}

export function BillingProvider({ children }: { children: React.ReactNode }) {
  const { config } = useApp();
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [paywall, setPaywall] = useState<{ open: boolean; kind?: UsageKind }>({ open: false });
  const [buying, setBuying] = useState(false);

  const refresh = useCallback(async () => {
    const next = await fetchStatus();
    if (next) setStatus(next);
  }, []);

  useEffect(() => {
    let active = true;
    void fetchStatus().then((next) => active && next && setStatus(next));
    return () => {
      active = false;
    };
  }, []);

  const openPaywall = useCallback((kind?: UsageKind) => setPaywall({ open: true, kind }), []);

  const ensure = useCallback(
    (kind: UsageKind) => {
      if (!status || canAfford(status, kind)) return true;
      openPaywall(kind);
      return false;
    },
    [status, openPaywall],
  );

  const handlePaymentError = useCallback(
    (error: unknown, kind: UsageKind) => {
      if (!(error instanceof ApiError) || error.code !== "PAYMENT_REQUIRED") return false;
      void refresh();
      openPaywall(kind);
      return true;
    },
    [refresh, openPaywall],
  );

  const buy = async () => {
    setBuying(true);
    try {
      const checkout = await prepareCheckout();
      // Our dialog traps focus and blocks clicks outside it, so it steps aside for Razorpay's window.
      setPaywall((p) => ({ ...p, open: false }));
      await new Promise((resolve) => setTimeout(resolve, 250));
      const paid = await checkout.pay({ name: config.user?.name, email: config.user?.email });
      if (!paid) {
        // Closed without paying: back to the offer, so they can try again or say not now.
        setPaywall((p) => ({ ...p, open: true }));
        return;
      }
      const toastId = toast.loading("Adding your credits…");
      try {
        const next = await verifyPayment(paid);
        setStatus(next);
        celebrate();
        toast.success(`${CREDIT_PACK.credits} credits added`, { id: toastId, description: `You have ${next.credits} credits.` });
      } catch (error) {
        toast.error(errorMessage(error, "We couldn't confirm the payment. If you were charged, your credits will appear shortly."), { id: toastId });
        void refresh();
      }
    } catch (error) {
      toast.error(errorMessage(error, "The payment didn't go through. You haven't been charged."));
    } finally {
      setBuying(false);
    }
  };

  const value = useMemo(() => ({ status, refresh, ensure, handlePaymentError, openPaywall }), [status, refresh, ensure, handlePaymentError, openPaywall]);

  return (
    <BillingContext.Provider value={value}>
      {children}
      <Paywall
        open={paywall.open}
        kind={paywall.kind}
        status={status}
        buying={buying}
        onBuy={() => void buy()}
        onOpenChange={(open) => setPaywall((p) => ({ ...p, open }))}
      />
    </BillingContext.Provider>
  );
}

/* ---------------------------------------------------------------- Razorpay Checkout */

interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", handler: (response: { error?: { description?: string } }) => void) => void;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let checkoutScript: Promise<RazorpayConstructor> | null = null;

/** Loads Razorpay's Checkout script once, the first time someone buys. */
function loadCheckout(): Promise<RazorpayConstructor> {
  const existing = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
  if (existing) return Promise.resolve(existing);
  checkoutScript ??= new Promise<RazorpayConstructor>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => {
      const loaded = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
      if (loaded) resolve(loaded);
      else reject(new Error("The payment window didn't load. Please try again."));
    };
    script.onerror = () => {
      checkoutScript = null;
      script.remove();
      reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    };
    document.head.appendChild(script);
  });
  return checkoutScript;
}

interface OrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  credits: number;
}

/**
 * Step one of buying: load Checkout and create the order (the paywall shows "busy" meanwhile).
 * `pay` then opens Razorpay's window and resolves with its signed result, or null if closed.
 */
async function prepareCheckout() {
  const [Razorpay, order] = await Promise.all([loadCheckout(), apiFetch<OrderResponse>("/api/billing/order", { method: "POST" })]);
  const pay = (prefill: { name?: string | null; email?: string | null }) =>
    new Promise<RazorpaySuccess | null>((resolve, reject) => {
      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "Postly",
        description: `${order.credits} credits`,
        prefill: { name: prefill.name ?? undefined, email: prefill.email ?? undefined },
        theme: { color: "#378fe9" },
        handler: (response: RazorpaySuccess) => resolve(response),
        modal: { ondismiss: () => resolve(null) },
      });
      checkout.on("payment.failed", (response) => {
        // Checkout lets the buyer retry in place; this reports the attempt that failed.
        toast.error(response.error?.description ?? "The payment failed. You haven't been charged.", { id: "payment-failed" });
      });
      try {
        checkout.open();
      } catch (error) {
        reject(error);
      }
    });
  return { pay };
}

/** The server checks Razorpay's signature and the order, then adds the credits once. */
function verifyPayment(paid: RazorpaySuccess) {
  return apiFetch<BillingStatus>("/api/billing/verify", {
    method: "POST",
    json: { orderId: paid.razorpay_order_id, paymentId: paid.razorpay_payment_id, signature: paid.razorpay_signature },
  });
}

/* ---------------------------------------------------------------- Paywall */

function Paywall({
  open,
  kind,
  status,
  buying,
  onBuy,
  onOpenChange,
}: {
  open: boolean;
  kind?: UsageKind;
  status: BillingStatus | null;
  buying: boolean;
  onBuy: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  const outOf = kind && status && !canAfford(status, kind);

  return (
    <Dialog open={open} onOpenChange={(next) => !buying && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-[12px] bg-[#378fe9] text-white" style={{ rotate: "-6deg" }}>
            <Sparkles className="size-5" />
          </div>
          <DialogTitle>
            {outOf ? (kind === "post" ? `You've used your ${FREE_POSTS} free posts` : `You've used your ${FREE_CAROUSELS} free carousels`) : "Get more credits"}
          </DialogTitle>
          <DialogDescription>Pay once, no subscription. Top up again whenever you run low.</DialogDescription>
        </DialogHeader>

        <div className="rounded-[20px] bg-muted/60 p-1.5 ring-1 ring-black/[0.03] dark:bg-muted/40 dark:ring-white/5">
          <div className="rounded-[16px] bg-card p-4 ring-1 ring-black/5 dark:ring-white/5">
            <p className="flex items-baseline gap-2">
              <span className="text-4xl font-semibold tracking-[-0.04em]">{CREDIT_PACK.price}</span>
              <span className="text-sm text-muted-foreground">for {CREDIT_PACK.credits} credits</span>
            </p>
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">
              {[
                `${CREDIT_COST.post} credit per post (three drafts)`,
                `${CREDIT_COST.carousel} credits per carousel`,
                "Credits never expire",
              ].map((line) => (
                <li key={line} className="flex items-center gap-2">
                  <Check className="size-3.5 shrink-0 text-success" aria-hidden /> {line}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {status ? (
          <p className="text-xs text-muted-foreground">
            Now: {allowanceLabel(status, "post")} · {allowanceLabel(status, "carousel")}
          </p>
        ) : null}

        {status && !status.configured ? (
          <p className="rounded-xl border border-warning/40 bg-warning/5 px-3 py-2 text-xs">
            Payments aren&apos;t set up on this server. Add <code className="font-mono">RAZORPAY_KEY_ID</code> and{" "}
            <code className="font-mono">RAZORPAY_KEY_SECRET</code> to the environment.
          </p>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={buying}>
            Not now
          </Button>
          <ActionButton onClick={onBuy} busy={buying} busyLabel="Opening payment…" disabled={!buying && status?.configured === false}>
            Pay {CREDIT_PACK.price}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
