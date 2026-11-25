import Link from "next/link";
import { Suspense } from "react";
import { Show } from "@clerk/nextjs";
import {
  ArrowRight,
  CalendarClock,
  Check,
  GalleryHorizontalEnd,
  ImageIcon,
  ListChecks,
  MessageSquareText,
  PenLine,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo, LogoMark } from "@/components/layout/logo";
import { LinkedInPreview } from "@/components/preview/linkedin-preview";
import { ScaledSlide } from "@/components/carousel/slide";
import { TemplateIcon } from "@/components/templates/template-icon";
import { THEMES } from "@/lib/carousel/themes";
import { THEME_KEYS, type CarouselDesign, type CarouselSlide } from "@/lib/carousel/types";
import { TEMPLATES } from "@/lib/templates";
import { POST_FORMAT_LABELS, POST_FORMATS } from "@/lib/validations/post-form";
import { VARIATION_LABELS, VARIATION_KEYS } from "@/types";

const EXAMPLE_POST = `Our 3-person team shipped a working demo in 24 hours, and the part I'm proudest of is the bug we almost didn't fix.

At 3 a.m. the payment flow broke on every second request. We had a choice: cut the feature or find the race condition.

We found it. Two hours, one whiteboard, a lot of chai.

What I'm taking away:
1. Write the boring test first.
2. Say "I don't know" out loud early.
3. Sleep is a feature, not a bug.

Thank you to my teammates for staying calm when I didn't.`;

const EXAMPLE_SLIDES: CarouselSlide[] = [
  { id: "s1", layout: "cover", eyebrow: "Hackathon notes", title: "The bug we almost didn't fix", body: "", items: [] },
  {
    id: "s2",
    layout: "list",
    eyebrow: "",
    title: "What I'm taking away",
    body: "",
    items: ["Write the boring test first", "Say “I don't know” early", "Sleep is a feature"],
  },
  { id: "s3", layout: "stat", eyebrow: "", title: "24h", body: "From idea to a working demo, with 3 people", items: [] },
];

const design = (theme: CarouselDesign["theme"]): CarouselDesign => ({
  theme,
  showSignature: true,
  showNumbers: true,
  name: "Your name",
  handle: "What you do",
});

const FAQ = [
  {
    q: "Will it make things up about me?",
    a: "No. The writer is only allowed to use what you tell it: no invented quotes, numbers, awards or roles. If you attended, the post says you attended. If your notes are thin, you get a shorter, honest post instead of padding.",
  },
  {
    q: "Which LinkedIn account does it post to?",
    a: "The one you sign in with. Sign in with LinkedIn once, and the same connection is used to publish. You confirm every post before it goes out, and you can disconnect at any time from your account menu.",
  },
  {
    q: "Is my LinkedIn password stored anywhere?",
    a: "Never. You sign in on LinkedIn's own page, and the access it grants is held by our sign-in provider, not in this app's database or your browser.",
  },
  {
    q: "How do carousels work on LinkedIn?",
    a: "LinkedIn shows a PDF as a swipeable document post. Content Studio turns your post into slides, lets you pick a look and edit every slide, then posts the PDF for you or lets you download it.",
  },
  {
    q: "Can I schedule posts?",
    a: "Yes. Pick a date and time and the post goes out automatically, even with the app closed. Everything scheduled and published shows on a calendar.",
  },
  {
    q: "What languages can it write in?",
    a: "English, Hindi and Marathi. Names, event names and technical terms stay exactly as you wrote them.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. Every screen, from writing to the carousel editor and calendar, is built to work on a phone as well as a laptop.",
  },
];

function AuthActions({ compact = false }: { compact?: boolean }) {
  return (
    <Suspense fallback={<div className="h-8 w-32" />}>
      <Show
        when="signed-in"
        fallback={
          <div className="flex items-center gap-2">
            {compact ? (
              <Button variant="ghost" className="hidden sm:inline-flex" asChild>
                <Link href="/sign-in">Sign in</Link>
              </Button>
            ) : (
              <Button variant="ghost" asChild>
                <Link href="/sign-in">Sign in</Link>
              </Button>
            )}
            <Button asChild>
              <Link href="/sign-up">Get started</Link>
            </Button>
          </div>
        }
      >
        <Button asChild>
          <Link href="/dashboard">
            Open the app <ArrowRight />
          </Link>
        </Button>
      </Show>
    </Suspense>
  );
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
      <p className="mb-3 text-sm font-medium text-brand">{eyebrow}</p>
      <h2 className="text-3xl font-semibold text-balance sm:text-4xl">{title}</h2>
      {description ? <p className="mt-4 text-base text-pretty text-muted-foreground">{description}</p> : null}
    </div>
  );
}

export function Landing() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="Content Studio home">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#how-it-works" className="hover:text-foreground">
              How it works
            </a>
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#carousels" className="hover:text-foreground">
              Carousels
            </a>
            <a href="#faq" className="hover:text-foreground">
              FAQ
            </a>
          </nav>
          <AuthActions compact />
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b">
          <div
            aria-hidden
            className="absolute inset-0 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:48px_48px] opacity-50 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
          />
          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:py-24">
            <div className="min-w-0">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                <ShieldCheck className="size-3.5 text-success" /> Only what you actually did. Nothing invented.
              </p>
              <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                Turn what you did into LinkedIn posts people read.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
                Describe the meetup, the hackathon, the talk. Get three drafts in your voice, turn the best one into a carousel, and post or
                schedule it, all in one place.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button size="lg" className="h-11 px-5 text-[15px]" asChild>
                  <Link href="/sign-up">
                    <PenLine /> Write your first post
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="h-11 px-5 text-[15px]" asChild>
                  <a href="#how-it-works">See how it works</a>
                </Button>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">Sign in with LinkedIn. You approve every post before it goes out.</p>
            </div>

            <div className="relative mx-auto w-full max-w-[520px] min-w-0">
              <div className="rounded-2xl bg-(--li-canvas) p-3 shadow-xl ring-1 ring-black/5 sm:p-4">
                <LinkedInPreview content={EXAMPLE_POST} name="Your name" headline="What you do · Where you are" images={[]} device="mobile" />
              </div>
              <p className="absolute -top-3 right-4 rounded-full bg-foreground px-2.5 py-1 text-[11px] font-medium text-background">Example</p>
              <div className="mt-6 flex items-center justify-center" aria-label="The same post as carousel slides">
                {EXAMPLE_SLIDES.map((slide, i) => (
                  <div
                    key={slide.id}
                    className={
                      i === 0
                        ? "z-10 -rotate-6 overflow-hidden rounded-lg shadow-lg ring-1 ring-black/10"
                        : i === 1
                          ? "z-20 -mx-4 overflow-hidden rounded-lg shadow-xl ring-1 ring-black/10"
                          : "z-10 rotate-6 overflow-hidden rounded-lg shadow-lg ring-1 ring-black/10"
                    }
                  >
                    <ScaledSlide width={124} slide={slide} index={i} total={3} design={design("paper")} avatarSrc={null} />
                  </div>
                ))}
              </div>
              <p className="mt-3 text-center text-xs text-muted-foreground">…and the same post as a carousel</p>
            </div>
          </div>
        </section>

        {/* Formats */}
        <section aria-label="Post formats" className="border-b bg-muted/30">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 sm:px-6">
            <p className="text-sm text-muted-foreground">One experience, many angles</p>
            <ul className="flex flex-wrap justify-center gap-2">
              {POST_FORMATS.filter((f) => f !== "auto").map((format) => (
                <li key={format} className="rounded-full border bg-card px-3 py-1.5 text-[13px]">
                  {POST_FORMAT_LABELS[format]}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-16 px-4 py-20 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="How it works"
              title="From “I was there” to posted in three steps"
              description="You bring the experience. Content Studio does the shaping, never the inventing."
            />
            <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                {
                  title: "Tell it what happened",
                  text: "The event, who you met, what you learned, a moment you remember. Add photos. Start from a template if you like.",
                  icon: MessageSquareText,
                },
                {
                  title: "Pick a draft and polish it",
                  text: "Three variations in different voices. Tighten the hook, shorten it, or rewrite a line, and see it exactly as LinkedIn will.",
                  icon: Sparkles,
                },
                {
                  title: "Post, schedule or make slides",
                  text: "Publish with your photos, schedule it for later, or turn it into a carousel. You confirm before anything goes live.",
                  icon: CalendarClock,
                },
              ].map((step, i) => (
                <li key={step.title} className="flex flex-col gap-4 rounded-2xl border bg-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold text-muted-foreground">0{i + 1}</span>
                    <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand dark:bg-brand/15">
                      <step.icon className="size-5" />
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="text-sm leading-6 text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16 border-y bg-muted/30 px-4 py-20 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHeading eyebrow="Features" title="Everything between the experience and the post" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
              <article className="flex flex-col gap-5 rounded-2xl border bg-card p-6 md:col-span-4">
                <div>
                  <h3 className="text-lg font-semibold">Three drafts, three voices</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Same facts, different structure: pick the one that sounds like you.</p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {VARIATION_KEYS.map((key, i) => (
                    <div key={key} className={i === 1 ? "rounded-xl border-2 border-brand bg-background p-3" : "rounded-xl border bg-background p-3"}>
                      <p className="text-[13px] font-medium">{VARIATION_LABELS[key]}</p>
                      <div className="mt-2 flex flex-col gap-1.5" aria-hidden>
                        <span className="h-1.5 w-full rounded bg-muted" />
                        <span className="h-1.5 w-4/5 rounded bg-muted" />
                        <span className="h-1.5 w-3/5 rounded bg-muted" />
                      </div>
                    </div>
                  ))}
                </div>
              </article>

              <article className="flex flex-col gap-4 rounded-2xl border bg-card p-6 md:col-span-2">
                <ShieldCheck className="size-6 text-success" />
                <h3 className="text-lg font-semibold">Never makes things up</h3>
                <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                  {["No invented quotes or numbers", "No inflated roles or wins", "Names only where you put them"].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" /> {item}
                    </li>
                  ))}
                </ul>
              </article>

              <article className="flex flex-col gap-4 rounded-2xl border bg-card p-6 md:col-span-2">
                <GalleryHorizontalEnd className="size-6 text-brand" />
                <h3 className="text-lg font-semibold">Carousels from any post</h3>
                <p className="text-sm text-muted-foreground">Slides written from your post, eight looks, your name and photo on every slide.</p>
                <div className="mt-auto flex gap-2" aria-hidden>
                  {EXAMPLE_SLIDES.map((slide, i) => (
                    <div key={slide.id} className="overflow-hidden rounded-md ring-1 ring-black/5">
                      <ScaledSlide width={64} slide={slide} index={i} total={3} design={design(["ink", "sunset", "meadow"][i] as CarouselDesign["theme"])} avatarSrc={null} />
                    </div>
                  ))}
                </div>
              </article>

              <article className="flex flex-col gap-4 rounded-2xl border bg-card p-6 md:col-span-2">
                <CalendarClock className="size-6 text-brand" />
                <h3 className="text-lg font-semibold">Schedule on a calendar</h3>
                <p className="text-sm text-muted-foreground">Pick a time and it posts itself, even with the app closed.</p>
                <div className="mt-auto grid grid-cols-7 gap-1" aria-hidden>
                  {Array.from({ length: 14 }, (_, i) => (
                    <span key={i} className="flex aspect-square items-center justify-center rounded-md bg-muted/60 text-[10px] text-muted-foreground">
                      {i === 3 || i === 9 ? <span className="size-1.5 rounded-full bg-brand" /> : i === 6 ? <span className="size-1.5 rounded-full bg-success" /> : null}
                    </span>
                  ))}
                </div>
              </article>

              <article className="flex flex-col gap-4 rounded-2xl border bg-card p-6 md:col-span-2">
                <ListChecks className="size-6 text-brand" />
                <h3 className="text-lg font-semibold">Checks before you post</h3>
                <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
                  {["Hook fits before “…more”", "Under LinkedIn's 3,000 characters", "No clichés or phrases you've banned"].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-brand" /> {item}
                    </li>
                  ))}
                </ul>
              </article>

              <article className="flex flex-col gap-4 rounded-2xl border bg-card p-6 md:col-span-3">
                <ImageIcon className="size-6 text-brand" />
                <h3 className="text-lg font-semibold">Photos go with the post</h3>
                <p className="text-sm text-muted-foreground">
                  Add event photos once. They appear in the preview and are posted with your text: one photo, or a gallery of up to six.
                </p>
              </article>

              <article className="flex flex-col gap-4 rounded-2xl border bg-card p-6 md:col-span-3">
                <Sparkles className="size-6 text-brand" />
                <h3 className="text-lg font-semibold">Edits that stay in your voice</h3>
                <p className="text-sm text-muted-foreground">
                  Sharpen the hook, make it shorter or more personal, or fix the grammar. Every change can be undone, and you can always reset to the
                  original.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Carousel themes */}
        <section id="carousels" className="scroll-mt-16 px-4 py-20 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="Carousels"
              title="Eight looks. Your words on every slide."
              description="Turn a post into a swipeable carousel in a click. Change the look, edit any slide, then post the PDF to LinkedIn or download it."
            />
            <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-8 lg:gap-3">
              {THEME_KEYS.map((key, i) => (
                <li key={key} className="shrink-0 snap-start">
                  <div className="overflow-hidden rounded-lg shadow-sm ring-1 ring-black/5">
                    <ScaledSlide
                      width={128}
                      slide={EXAMPLE_SLIDES[i % EXAMPLE_SLIDES.length]!}
                      index={i % EXAMPLE_SLIDES.length}
                      total={3}
                      design={design(key)}
                      avatarSrc={null}
                    />
                  </div>
                  <p className="mt-2 text-center text-xs text-muted-foreground">{THEMES[key].name}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Templates */}
        <section id="templates" className="scroll-mt-16 border-y bg-muted/30 px-4 py-20 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="Templates"
              title={`${TEMPLATES.length} starting points for real moments`}
              description="Each template sets the angle and the questions. You still write what actually happened."
            />
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TEMPLATES.map((template) => (
                <li key={template.slug}>
                  <Link
                    href={`/create?template=${template.slug}`}
                    className="group flex h-full items-start gap-3 rounded-xl border bg-card p-4 transition-[border-color,box-shadow] hover:border-foreground/20 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <TemplateIcon icon={template.icon} className="size-4 text-foreground/70" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{template.name}</span>
                      <span className="mt-0.5 block text-[13px] leading-5 text-muted-foreground">{template.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 px-4 py-20 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl">
            <SectionHeading eyebrow="FAQ" title="Questions people ask" />
            <div className="divide-y rounded-2xl border bg-card">
              {FAQ.map((item) => (
                <details key={item.q} className="group px-5 py-4 sm:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="px-4 pb-20 sm:px-6 sm:pb-24">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-3xl bg-foreground px-6 py-14 text-center text-background sm:py-16">
            <LogoMark className="size-10 rounded-xl bg-background text-foreground [&_svg]:size-5" />
            <h2 className="max-w-xl text-3xl font-semibold text-balance sm:text-4xl">You did the thing. Let&apos;s write it up.</h2>
            <p className="max-w-md text-background/70">Your next event is the perfect first post. It takes a few minutes.</p>
            <Button size="lg" variant="secondary" className="h-11 px-5 text-[15px]" asChild>
              <Link href="/sign-up">
                Get started <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#templates" className="hover:text-foreground">
              Templates
            </a>
            <a href="#faq" className="hover:text-foreground">
              FAQ
            </a>
            <Link href="/sign-in" className="hover:text-foreground">
              Sign in
            </Link>
          </nav>
          <p>Write about what you actually did.</p>
        </div>
      </footer>
    </div>
  );
}
