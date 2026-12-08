import Link from "next/link";
import { Suspense } from "react";
import { Show } from "@clerk/nextjs";
import {
  ArrowRight,
  FolderOpen,
  Layers,
  Palette,
  PenLine,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  BadgeCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo, LogoMark } from "@/components/layout/logo";
import { ScaledSlide } from "@/components/carousel/slide";
import { BorderBeam } from "@/components/marketing/border-beam";
import { FaqSection } from "@/components/marketing/faq-section";
import { FolderShowcase } from "@/components/marketing/folder-showcase";
import { GravityBox } from "@/components/marketing/gravity-box";
import { MobileNav } from "@/components/marketing/mobile-nav";
import { PricingSection } from "@/components/marketing/pricing-section";
import { MomentsGrid } from "@/components/marketing/moments-grid";
import { SiteFooter } from "@/components/marketing/site-footer";
import { LiveSticker, Reveal, RevealGroup } from "@/components/marketing/motion";
import { IconTile, StackedTitle, TITLE_TYPE } from "@/components/marketing/stacked-title";
import { wordDelays } from "@/components/marketing/word-delays";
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

/** Slide width inside each 21rem carousel card (336px minus padding). */
const CAROUSEL_CARD_SLIDE_WIDTH = 312;

const design = (theme: CarouselDesign["theme"]): CarouselDesign => ({
  theme,
  showSignature: true,
  showNumbers: true,
  name: "Your name",
  handle: "What you do",
});

const NAV_LINKS = [
  { href: "#showcase", label: "Examples" },
  { href: "#features", label: "Features" },
  { href: "#carousels", label: "Carousels" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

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
    a: "LinkedIn shows a PDF as a swipeable document post. Postly turns your post into slides, lets you pick a look and edit every slide, then posts the PDF for you or lets you download it.",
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
  const pill = "h-10 rounded-full bg-neutral-900 px-4 text-white hover:bg-neutral-800";
  return (
    <Suspense fallback={<div className="h-10 w-32" />}>
      <Show
        when="signed-in"
        fallback={
          <div className="flex items-center gap-1">
            <Button variant="ghost" className={cn("rounded-full hover:bg-black/5", compact && "hidden sm:inline-flex")} asChild>
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button className={pill} asChild>
              <Link href="/sign-in">
                Get started <ArrowRight />
              </Link>
            </Button>
          </div>
        }
      >
        <Button className={pill} asChild>
          <Link href="/dashboard">
            Open the app <ArrowRight />
          </Link>
        </Button>
      </Show>
    </Suspense>
  );
}

/** A section's heading: two lines (ink, then muted), the description follows them in. Must sit inside a RevealGroup. */
function SectionTitle({ lead, rest, description }: { lead: React.ReactNode; rest: React.ReactNode; description?: string }) {
  return (
    <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-14">
      <StackedTitle lead={lead} rest={rest} className="text-4xl sm:text-6xl" />
      {description ? (
        <Reveal as="p" delay={260} rise={8} className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
          {description}
        </Reveal>
      ) : null}
    </div>
  );
}

/** Hero headline lines: words and icon tiles, revealed one after another. */
const HERO_LINES: React.ReactNode[][] = [
  ["Turn", "what", "you", "did", <IconTile key="pen" icon={PenLine} className="rotate-[-6deg] bg-[#378fe9] text-white" />],
  ["into", <IconTile key="like" icon={ThumbsUp} className="rotate-[5deg] bg-neutral-900 text-white" />, "posts", "people", "read."],
];
const HERO_TEXT = "Turn what you did into posts people read.";

/** The hero headline, piece by piece, in CSS so it plays on first paint (see .reveal-on-load). */
function HeroHeadline() {
  const total = HERO_LINES.flat().length;
  const delays = wordDelays(total, 420);
  let n = 0;
  return (
    <h1 className={cn(TITLE_TYPE, "text-5xl text-balance sm:text-6xl lg:text-7xl")}>
      <span className="sr-only">{HERO_TEXT}</span>
      <span aria-hidden>
        {HERO_LINES.map((line, li) => (
          <span key={li} className={cn("block", li === 1 && "text-neutral-400")}>
            {line.map((item, i) => {
              const delay = delays[n++]!;
              return (
                <span key={i}>
                  <span className="reveal-on-load inline-block" style={{ "--delay": `${delay}ms`, "--rise": "0.3em", "--blur": "6px" } as React.CSSProperties}>
                    {item}
                  </span>
                  {i < line.length - 1 ? " " : null}
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </h1>
  );
}

/** Style for a hero element that reveals on first paint (see .reveal-on-load in globals.css). */
function onLoad(delay: number, rise: number, blur = 8): React.CSSProperties {
  return { "--delay": `${delay}ms`, "--rise": `${rise}px`, "--blur": `${blur}px` } as React.CSSProperties;
}


export function Landing() {
  return (
    // Always light, on pure white, whatever theme the app is in.
    <div className="theme-light min-h-dvh bg-white text-foreground [--background:oklch(1_0_0)]">
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
        <div className="relative mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 rounded-full bg-neutral-100/85 pr-2 pl-5 ring-1 ring-black/5 backdrop-blur-md">
          <div className="flex items-center gap-8">
            <Link href="/" aria-label="Postly home">
              <Logo />
            </Link>
            <nav aria-label="Sections" className="hidden items-center gap-1 text-sm font-medium text-neutral-700 md:flex">
              {NAV_LINKS.map((link) => (
                <a key={link.href} href={link.href} className="rounded-full px-3 py-1.5 transition-colors hover:bg-black/5 hover:text-neutral-900">
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-1">
            <AuthActions compact />
            <MobileNav links={NAV_LINKS} />
          </div>
        </div>
      </header>

      <main>
        {/* Without JavaScript nothing would reveal, so show everything as it is. */}
        <noscript>
          <style>{"[data-reveal]{opacity:1!important;transform:none!important;filter:none!important}"}</style>
        </noscript>

        {/* Hero */}
        <RevealGroup as="section" className="relative overflow-hidden px-4 pt-16 pb-10 sm:px-6 sm:pt-24 sm:pb-14">
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <BorderBeam
              size="md"
              colorVariant="colorful"
              theme="light"
              strength={0.7}
              style={onLoad(0, 0, 0)}
              className="reveal-on-load mb-6 rounded-full"
            >
              <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                <ShieldCheck className="size-3.5 text-success" /> Only what you actually did. Nothing invented.
              </p>
            </BorderBeam>
            <HeroHeadline />
            <p style={onLoad(300, 10)} className="reveal-on-load mt-6 max-w-2xl text-lg text-pretty text-muted-foreground">
              Describe the meetup, the hackathon, the talk. Get three drafts in your voice, turn the best one into a carousel, and post or
              schedule it.
            </p>
            <div style={onLoad(380, 8)} className="reveal-on-load mt-9 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" className="h-12 rounded-full px-6 text-[15px]" asChild>
                <Link href="/sign-in">
                  <PenLine /> Write your first post
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="h-12 rounded-full px-6 text-[15px]" asChild>
                <a href="#showcase">See examples</a>
              </Button>
            </div>
            <p style={onLoad(440, 0, 0)} className="reveal-on-load mt-4 text-xs text-muted-foreground">
              Sign in with LinkedIn. You approve every post before it goes out.
            </p>
          </div>

          {/* Reaction stickers around the headline (wide screens only, so they never cover text). Drag them around. */}
          <div className="pointer-events-none absolute inset-0 mx-auto hidden max-w-6xl lg:block">
            <LiveSticker draggable icon="like" color="#378fe9" rot={-12} size="80px" delay={520} className="pointer-events-auto absolute top-24 left-6" />
            <LiveSticker draggable icon="love" color="#df704d" rot={10} size="56px" delay={580} className="pointer-events-auto absolute top-72 left-20" />
            <LiveSticker draggable icon="celebrate" color="#6dae4f" rot={12} size="80px" delay={620} className="pointer-events-auto absolute top-28 right-8" />
            <LiveSticker draggable icon="insightful" color="#f5bb5c" rot={-8} size="56px" delay={650} className="pointer-events-auto absolute top-72 right-24" />
          </div>
        </RevealGroup>

        {/* Folders of example posts */}
        <RevealGroup as="section" id="showcase" className="scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <SectionTitle
              description="Real moments, written up honestly. Hover a folder, or tap it, to pull the posts out."
              lead={<>See your <IconTile icon={FolderOpen} className="rotate-[-6deg] bg-[#f5bb5c] text-neutral-900" /> story,</>}
              rest={<><IconTile icon={Send} className="rotate-[5deg] bg-neutral-900 text-white" /> posted.</>}
            />
            <FolderShowcase />
          </div>
        </RevealGroup>

        {/* Moments grid: a frosted panel of five cards */}
        <RevealGroup as="section" id="features" className="scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <SectionTitle
              description="From the first draft to the post going live, every step keeps your words, your facts and your timing."
              lead={<>Built around <IconTile icon={Sparkles} className="rotate-[-6deg] bg-[#8b7cf6] text-white" /></>}
              rest={<>what you actually <IconTile icon={BadgeCheck} className="rotate-[5deg] bg-[#5fd35a] text-neutral-900" /> did.</>}
            />
            <MomentsGrid />
          </div>
        </RevealGroup>

        {/* Carousel looks: a strip that drifts left to right, within the content width */}
        <RevealGroup as="section" id="carousels" className="scroll-mt-24 py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle
              description="Change the look, edit any slide, then post the PDF to LinkedIn or download it."
              lead={<>Eight <IconTile icon={Palette} className="rotate-[-6deg] bg-[#df704d] text-white" /> looks.</>}
              rest={<><IconTile icon={Layers} className="rotate-[5deg] bg-neutral-900 text-white" /> Your words on every slide.</>}
            />
          </div>
          <Reveal delay={280} rise={12}>
            <div className="marquee overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
              {/* Each copy holds the eight looks twice, so it's always wider than the strip and the loop never shows a gap. */}
              <div className="marquee-track marquee-track--left flex w-max" style={{ "--marquee-duration": "90s" } as React.CSSProperties}>
                {[0, 1].map((copy) => (
                  <ul key={copy} aria-hidden={copy === 1 ? true : undefined} className={cn("flex shrink-0 gap-3 pr-3", copy === 1 && "marquee-copy")}>
                    {[0, 1].flatMap((rep) =>
                      THEME_KEYS.map((key, i) => (
                        <li
                          key={`${rep}-${key}`}
                          aria-hidden={rep === 1 ? true : undefined}
                          className={cn("w-[21rem] shrink-0 rounded-[28px] bg-neutral-100 p-3", rep === 1 && "marquee-copy")}
                        >
                          <div className="overflow-hidden rounded-[20px] shadow-sm ring-1 ring-black/5">
                            <ScaledSlide
                              width={CAROUSEL_CARD_SLIDE_WIDTH}
                              slide={EXAMPLE_SLIDES[i % EXAMPLE_SLIDES.length]!}
                              index={i % EXAMPLE_SLIDES.length}
                              total={3}
                              design={design(key)}
                              avatarSrc={null}
                            />
                          </div>
                          <p className="px-3 pt-4 pb-2 text-lg font-semibold">{THEMES[key].name}</p>
                        </li>
                      )),
                    )}
                  </ul>
                ))}
              </div>
            </div>
          </Reveal>
        </RevealGroup>

        {/* Pricing */}
        <PricingSection />

        {/* FAQ */}
        <FaqSection items={FAQ} />

        {/* Closing CTA: press anywhere in the box to drop letters (hold to pour). */}
        <RevealGroup as="section" className="px-4 pb-16 sm:px-6 sm:pb-24">
          {/* The box itself stays put; its contents enter (one entrance, not two). The letters fall behind them. */}
          <GravityBox className="relative mx-auto flex min-h-[420px] max-w-6xl cursor-pointer flex-col items-center justify-center gap-6 overflow-hidden rounded-[32px] bg-neutral-950 px-6 py-16 text-center text-white sm:py-20">
            <Reveal rise={0} blur={0} className="relative z-10">
              <LogoMark className="size-11" />
            </Reveal>
            <StackedTitle
              delay={80}
              className="relative z-10 max-w-3xl text-4xl sm:text-6xl"
              restClassName="text-white/45"
              lead={<>Ready to post <IconTile icon={Rocket} className="rotate-[-6deg] bg-[#378fe9] text-white" /></>}
              rest={<>what you actually did?</>}
            />
            <Reveal as="p" delay={340} rise={8} blur={0} className="relative z-10 max-w-md text-white/70">
              Your next event is the perfect first post. It takes a few minutes.
            </Reveal>
            <Reveal delay={420} rise={8} blur={0} className="relative z-10">
              <Button size="lg" className="h-12 rounded-full bg-white px-6 text-[15px] text-neutral-900 hover:bg-white/90" asChild>
                <Link href="/sign-in">
                  Get started <ArrowRight />
                </Link>
              </Button>
            </Reveal>
            <Reveal as="p" delay={600} rise={0} blur={0} className="relative z-10 text-xs text-white/40">
              Psst: click anywhere in here. Hold to pour.
            </Reveal>
            <LiveSticker icon="like" color="#378fe9" rot={-14} size="56px" delay={520} className="absolute top-8 left-8 z-10 hidden sm:block" />
            <LiveSticker icon="celebrate" color="#6dae4f" rot={12} size="56px" delay={580} className="absolute right-10 bottom-10 z-10 hidden sm:block" />
          </GravityBox>
        </RevealGroup>
      </main>

      <SiteFooter />
    </div>
  );
}
