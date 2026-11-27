import Link from "next/link";
import { Check, Gift, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal, RevealGroup } from "@/components/marketing/motion";
import { IconTile, StackedTitle } from "@/components/marketing/stacked-title";
import { CREDIT_COST, CREDIT_PACK, FREE_CAROUSELS, FREE_POSTS } from "@/lib/billing/plans";

// Prices, credits and costs come from the billing plan, so the page always matches what's charged.

const PLANS = [
  {
    name: "Free",
    tagline: "To see if it's for you.",
    price: "₹0",
    unit: "to start",
    note: "No card needed",
    cta: "Start for free",
    features: [
      `${FREE_POSTS} posts, three drafts each`,
      `${FREE_CAROUSELS} carousels`,
      "All eight carousel looks",
      "Post or schedule to LinkedIn",
    ],
  },
  {
    name: "Credits",
    tagline: "Pay only for what you post.",
    price: CREDIT_PACK.price,
    unit: `for ${CREDIT_PACK.credits} credits`,
    note: "No subscription. Top up when you run low.",
    cta: "Get started",
    features: [
      "Everything in Free",
      `${CREDIT_COST.post} credit per post (three drafts)`,
      `${CREDIT_COST.carousel} credits per carousel`,
      "Schedule as many as you like",
    ],
  },
];

export function PricingSection() {
  return (
    <RevealGroup as="section" id="pricing" className="scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-4xl">
        <div className="mx-auto mb-12 max-w-2xl text-center sm:mb-14">
          <StackedTitle
            className="text-5xl sm:text-7xl"
            lead={<>Start <IconTile icon={Gift} className="rotate-[-6deg] bg-[#5fd35a] text-neutral-900" /> free.</>}
            rest={<><IconTile icon={PenLine} className="rotate-[4deg] bg-neutral-900 text-white" /> {FREE_POSTS} posts on us.</>}
          />
          <Reveal as="p" delay={260} rise={8} className="mt-6 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            Every account starts with {FREE_POSTS} posts and {FREE_CAROUSELS} carousels, free. After that, buy credits only when you
            need them. No subscription.
          </Reveal>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {PLANS.map((plan, i) => (
            <Reveal key={plan.name} delay={260 + i * 80} rise={16} className="flex flex-col rounded-[28px] bg-neutral-100 p-7 sm:p-8">
              <h3 className="text-lg font-semibold">{plan.name}</h3>
              <p className="text-sm text-muted-foreground">{plan.tagline}</p>
              <p className="mt-5 flex items-baseline gap-2">
                <span className="text-5xl font-semibold tracking-[-0.04em] sm:text-6xl">{plan.price}</span>
                <span className="text-sm text-muted-foreground">{plan.unit}</span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{plan.note}</p>
              <Button className="mt-6 h-12 w-full rounded-full bg-neutral-900 text-[15px] text-white hover:bg-neutral-800" asChild>
                <Link href="/sign-in">{plan.cta}</Link>
              </Button>
              <ul className="mt-7 flex flex-col gap-3 text-[15px]">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-3">
                    <Check className="size-4 shrink-0" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </RevealGroup>
  );
}
