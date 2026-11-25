import Link from "next/link";
import { Suspense } from "react";
import { Show } from "@clerk/nextjs";
import {
  ArrowRight,
  CalendarClock,
  Check,
  GalleryHorizontalEnd,
  Heart,
  Lightbulb,
  PartyPopper,
  PenLine,
  Scissors,
  Send,
  ShieldCheck,
  Sparkles,
  SpellCheck,
  ThumbsUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo, LogoMark } from "@/components/layout/logo";
import { ScaledSlide } from "@/components/carousel/slide";
import { FolderShowcase } from "@/components/marketing/folder-showcase";
import { THEMES } from "@/lib/carousel/themes";
import { THEME_KEYS, type CarouselDesign, type CarouselSlide } from "@/lib/carousel/types";
import { cn } from "@/lib/utils";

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
    a: "No. The writer is only allowed to use what you tell it: no invented quotes, numbers, awards or roles. If you attended, the post says you attended.",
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
    a: "English, Hindi, Hinglish and Marathi. Names, event names and technical terms stay exactly as you wrote them.",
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

function SectionTitle({ children, description }: { children: React.ReactNode; description?: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
      <h2 className="text-4xl font-medium tracking-tight text-balance sm:text-5xl">{children}</h2>
      {description ? <p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">{description}</p> : null}
    </div>
  );
}

/** A die-cut "sticker": an icon on a thick white border with a soft shadow, slightly tilted. */
function Sticker({
  icon: Icon,
  color,
  rotate = 0,
  size = "md",
  className,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  color: string;
  rotate?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      style={{ transform: `rotate(${rotate}deg)`, background: color }}
      className={cn(
        "inline-flex items-center justify-center rounded-[30%] border-[3px] border-white text-white shadow-[0_6px_16px_-4px_rgba(0,0,0,0.25)] transition-transform duration-200 ease-out hover:scale-110",
        size === "sm" ? "size-10" : size === "md" ? "size-14" : "size-20",
        className,
      )}
    >
      <Icon className={size === "sm" ? "size-5" : size === "md" ? "size-7" : "size-10"} strokeWidth={2.25} />
    </span>
  );
}

const STUDIO_ITEMS = [
  "Three drafts in your voice",
  "Carousels from any post",
  "Photos that post with your text",
  "Scheduling on a calendar",
  "Checks before you post",
  "Nothing invented, ever",
];

const POLISH_KEYS = [
  { icon: Sparkles, label: "Sharpen", tint: "#7c3aed" },
  { icon: Scissors, label: "Shorter", tint: "#0a66c2" },
  { icon: SpellCheck, label: "Grammar", tint: "#dc2626" },
];

export function Landing() {
  return (
    // Always light, on pure white, whatever theme the app is in.
    <div className="theme-light min-h-dvh bg-white text-foreground [--background:oklch(1_0_0)]">
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="Content Studio home">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#showcase" className="hover:text-foreground">
              Examples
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
        <section className="relative overflow-hidden px-4 pt-16 pb-10 sm:px-6 sm:pt-24 sm:pb-14">
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="size-3.5 text-success" /> Only what you actually did. Nothing invented.
            </p>
            <h1 className="text-5xl font-medium tracking-tight text-balance sm:text-6xl lg:text-7xl">
              Turn what you did into LinkedIn posts people read.
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-pretty text-muted-foreground">
              Describe the meetup, the hackathon, the talk. Get three drafts in your voice, turn the best one into a carousel, and post or
              schedule it.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" className="h-12 rounded-full px-6 text-[15px]" asChild>
                <Link href="/sign-up">
                  <PenLine /> Write your first post
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="h-12 rounded-full px-6 text-[15px]" asChild>
                <a href="#showcase">See examples</a>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Sign in with LinkedIn. You approve every post before it goes out.</p>
          </div>

          {/* Reaction stickers around the headline (wide screens only, so they never cover text). */}
          <div aria-hidden className="pointer-events-none absolute inset-0 mx-auto hidden max-w-6xl lg:block">
            <Sticker icon={ThumbsUp} color="#378fe9" rotate={-12} size="lg" className="pointer-events-auto absolute top-24 left-6" />
            <Sticker icon={Heart} color="#df704d" rotate={10} className="pointer-events-auto absolute top-72 left-20" />
            <Sticker icon={PartyPopper} color="#6dae4f" rotate={12} size="lg" className="pointer-events-auto absolute top-28 right-8" />
            <Sticker icon={Lightbulb} color="#f5bb5c" rotate={-8} className="pointer-events-auto absolute top-72 right-24" />
          </div>
        </section>

        {/* Folders of example posts */}
        <section id="showcase" className="scroll-mt-16 px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <SectionTitle description="Real moments, written up honestly. Hover a folder, or tap it, to pull the posts out.">See your story, posted.</SectionTitle>
            <FolderShowcase />
          </div>
        </section>

        {/* Bento */}
        <section id="features" className="scroll-mt-16 px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <SectionTitle>Everything you need to post with confidence.</SectionTitle>
            <div className="grid grid-cols-1 gap-6 text-neutral-900 lg:grid-cols-3">
              {/* What's in the studio */}
              <article className="relative flex flex-col overflow-hidden rounded-[28px] bg-gradient-to-b from-[#fdeea0] to-[#fcd94a] p-8 ring-1 ring-black/5 lg:row-span-2">
                <h3 className="text-[28px] leading-tight font-medium tracking-tight">What&apos;s in the studio</h3>
                <ul className="mt-6 flex flex-col gap-4">
                  {STUDIO_ITEMS.map((item) => (
                    <li key={item} className="flex items-center gap-3 text-[15px] font-medium">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/80 shadow-sm">
                        <Check className="size-3.5" strokeWidth={2.5} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-10 flex flex-wrap items-end gap-3 lg:mt-auto">
                  <Sticker icon={ThumbsUp} color="#378fe9" rotate={-10} size="lg" />
                  <Sticker icon={Heart} color="#df704d" rotate={8} />
                  <Sticker icon={Lightbulb} color="#e5a823" rotate={-4} size="sm" />
                </div>
              </article>

              {/* Carousels */}
              <article className="relative flex min-h-[340px] flex-col overflow-hidden rounded-[28px] bg-gradient-to-b from-[#ff8f97] to-[#f2606d] p-8 text-white ring-1 ring-black/5">
                <h3 className="text-[28px] leading-tight font-medium tracking-tight">Carousels in a click</h3>
                <p className="mt-3 max-w-[30ch] text-[15px] leading-6 text-white/90">Any post becomes swipeable slides. Pick a look, edit any slide, post the PDF.</p>
                <div className="pointer-events-none absolute -right-6 -bottom-8 flex items-end" aria-hidden>
                  {EXAMPLE_SLIDES.map((slide, i) => (
                    <div
                      key={slide.id}
                      className={cn(
                        "overflow-hidden rounded-xl shadow-xl ring-1 ring-black/10",
                        i === 0 ? "z-10 translate-y-3 -rotate-8" : i === 1 ? "z-20 -mx-6" : "z-10 translate-y-4 rotate-6",
                      )}
                    >
                      <ScaledSlide width={112} slide={slide} index={i} total={3} design={design(["paper", "ink", "meadow"][i] as CarouselDesign["theme"])} avatarSrc={null} />
                    </div>
                  ))}
                </div>
                <Sticker icon={GalleryHorizontalEnd} color="#7c3aed" rotate={-12} size="sm" className="absolute bottom-32 left-8 z-30" />
              </article>

              {/* Polish keys */}
              <article className="flex min-h-[340px] flex-col rounded-[28px] bg-gradient-to-b from-[#e6f7d0] to-[#b9e88a] p-8 ring-1 ring-black/5">
                <h3 className="text-[28px] leading-tight font-medium tracking-tight">Polish in one tap. Undo in one more.</h3>
                <p className="mt-3 text-[15px] leading-6 text-neutral-700">Sharpen the hook, make it shorter, fix the grammar. Every change stays in your voice.</p>
                <div className="mt-auto grid grid-cols-3 gap-3 pt-8" aria-hidden>
                  {POLISH_KEYS.map(({ icon: Icon, label, tint }) => (
                    <div key={label} className="flex flex-col items-center gap-2">
                      <span className="flex aspect-square w-full max-w-[84px] items-center justify-center rounded-2xl bg-white shadow-[0_5px_0_0_rgba(0,0,0,0.12)] transition-[transform,box-shadow] duration-100 ease-out active:translate-y-1 active:shadow-[0_1px_0_0_rgba(0,0,0,0.12)]">
                        <Icon className="size-8" strokeWidth={2.25} style={{ color: tint }} />
                      </span>
                      <span className="text-xs text-neutral-700">{label}</span>
                    </div>
                  ))}
                </div>
              </article>

              {/* Scheduling */}
              <article className="grid grid-cols-1 items-center gap-10 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#e8f0ff] to-[#c9dbff] p-8 ring-1 ring-black/5 md:grid-cols-2 lg:col-span-2">
                <div>
                  <h3 className="text-[28px] leading-tight font-medium tracking-tight">
                    Scheduled.
                    <br />
                    Posted. Done.
                  </h3>
                  <p className="mt-3 text-[15px] leading-6 text-neutral-700">
                    Write it tonight, post it at 9 tomorrow. Scheduled posts go out on their own, even with the app closed, and land on your calendar.
                  </p>
                  <Button className="mt-6 h-11 rounded-full bg-neutral-900 px-5 text-white hover:bg-neutral-800" asChild>
                    <Link href="/sign-up">
                      Sign in with LinkedIn <ArrowRight />
                    </Link>
                  </Button>
                </div>
                <div className="relative mx-auto w-full max-w-sm pt-8" aria-hidden>
                  <Sticker icon={Send} color="#0a66c2" rotate={12} size="sm" className="absolute -top-1 -right-2 z-30" />
                  <div className="mx-4 flex items-center gap-3 rounded-2xl bg-white/70 px-4 py-3 shadow-sm">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-amber-100">
                      <CalendarClock className="size-4 text-amber-600" />
                    </span>
                    <span className="text-[13px] font-medium">Scheduled · Tomorrow, 9:00</span>
                  </div>
                  <div className="mx-2 -mt-1.5 flex items-center gap-3 rounded-2xl bg-white/85 px-4 py-3 shadow-sm">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-pink-100">
                      <GalleryHorizontalEnd className="size-4 text-pink-600" />
                    </span>
                    <span className="text-[13px] font-medium">Carousel ready · 6 slides</span>
                  </div>
                  <div className="-mt-1.5 flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-lg">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-blue-100">
                      <Check className="size-4 text-blue-600" strokeWidth={2.5} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">Published to LinkedIn</span>
                      <span className="block truncate text-xs text-neutral-500">Your hackathon recap is live</span>
                    </span>
                    <span className="rounded-full bg-neutral-900 px-3.5 py-1.5 text-xs font-medium text-white">View</span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Carousel looks */}
        <section id="carousels" className="scroll-mt-16 px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <SectionTitle description="Change the look, edit any slide, then post the PDF to LinkedIn or download it.">
              Eight looks. Your words on every slide.
            </SectionTitle>
            <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-8 lg:gap-3">
              {THEME_KEYS.map((key, i) => (
                <li key={key} className="shrink-0 snap-start">
                  <div className="overflow-hidden rounded-xl shadow-sm ring-1 ring-black/5 transition-transform duration-200 ease-out hover:-translate-y-1 hover:-rotate-2">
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

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <SectionTitle>Questions people ask.</SectionTitle>
            <div className="divide-y rounded-[28px] border bg-card">
              {FAQ.map((item) => (
                <details key={item.q} className="group px-6 py-5 sm:px-8">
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
        <section className="px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-6 overflow-hidden rounded-[32px] bg-neutral-950 px-6 py-16 text-center text-white sm:py-20">
            <LogoMark className="size-11 rounded-xl bg-white text-neutral-900 [&_svg]:size-5" />
            <h2 className="max-w-2xl text-4xl font-medium tracking-tight text-balance sm:text-5xl">Ready to post what you actually did?</h2>
            <p className="max-w-md text-white/70">Your next event is the perfect first post. It takes a few minutes.</p>
            <Button size="lg" className="h-12 rounded-full bg-white px-6 text-[15px] text-neutral-900 hover:bg-white/90" asChild>
              <Link href="/sign-up">
                Get started <ArrowRight />
              </Link>
            </Button>
            <Sticker icon={ThumbsUp} color="#378fe9" rotate={-14} className="absolute top-8 left-8 hidden sm:inline-flex" />
            <Sticker icon={PartyPopper} color="#6dae4f" rotate={12} className="absolute right-10 bottom-10 hidden sm:inline-flex" />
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
            <a href="#carousels" className="hover:text-foreground">
              Carousels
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
