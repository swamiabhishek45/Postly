import { CalendarClock, Check, MousePointer2, Zap } from "lucide-react";
import { PhonePostMockup } from "@/components/preview/post-preview";
import { cn } from "@/lib/utils";
import { Reveal } from "./motion";

/** A round initials avatar as an image URL (the post preview takes a photo URL). */
function initialsAvatar(name: string, color: string) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${color}"/><text x="48" y="60" text-anchor="middle" font-family="system-ui, sans-serif" font-size="36" font-weight="600" fill="#fff">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Event chips for the "any moment" card: offset rows, like a cloud spilling off the edge. */
const MOMENT_ROWS = [
  ["Meetups", "Hackathons", "Conferences", "Lightning talks", "Fireside chats", "Hack nights"],
  ["Workshops", "First PR merged", "Webinars", "Certifications", "New job", "Talks"],
  ["Community events", "Side projects", "Demo days", "Promotions", "Podcasts", "Retros"],
  ["Open source", "Internships", "Speaking gigs", "Launches", "Graduation", "Meet-and-greets"],
  ["Study jams", "Bootcamps", "Team offsites", "Awards", "Volunteering", "Game jams"],
  ["Mentoring", "Career fairs", "Product launches", "Panels", "Code reviews", "AMAs"],
];

/** Upcoming posts for the scheduling card; the list streams upward on hover. */
const SCHEDULED = [
  { name: "Kabir Shah", color: "#10b981", title: "Hackathon recap", meta: "Tomorrow · 9:00 AM · 3 photos" },
  { name: "Meera Iyer", color: "#ec4899", title: "DevFest takeaways", meta: "Fri · 6:30 PM · Carousel" },
  { name: "Arjun Rao", color: "#3b82f6", title: "First PR merged", meta: "Sat · 10:00 AM · Text" },
  { name: "Priya Nair", color: "#f59e0b", title: "Design systems meetup", meta: "Mon · 8:45 AM · 2 photos" },
  { name: "Ananya Das", color: "#8b5cf6", title: "36 hours of ML", meta: "Tue · 7:15 PM · Carousel" },
];
const ROW_OFFSETS = ["pl-0", "pl-10", "pl-2", "pl-8", "pl-4", "pl-12"];
/** Slightly different speeds per row, so the cloud doesn't move in lockstep. */
const ROW_DURATIONS = [26, 22, 28, 24, 30, 25];

/** The draft's lines, in the order they rewrite on hover. */
const DRAFT_SECTIONS: { label: string; bars: [string, number][] }[] = [
  { label: "Hook", bars: [["w-1/2 bg-amber-300", 2]] },
  { label: "Story", bars: [["w-4/5 bg-neutral-200", 3], ["w-3/5 bg-rose-300", 4]] },
  { label: "Takeaways", bars: [["w-2/3 bg-rose-300", 5], ["w-1/2 bg-neutral-200", 6]] },
];
/** Start times for the rewrite, with gaps that shrink so it reads as one stroke. */
const WRITE_DELAYS = [0, 70, 130, 180, 220, 250, 275];
const writeDelay = (i: number) => ({ "--write-delay": `${WRITE_DELAYS[i] ?? 275}ms` }) as React.CSSProperties;

function Card({ delay, className, children }: { delay: number; className: string; children: React.ReactNode }) {
  return (
    <Reveal as="article" delay={delay} rise={20} className={cn("group relative flex min-h-[320px] flex-col overflow-hidden rounded-[28px] p-7 ring-1 ring-black/5", className)}>
      {children}
    </Reveal>
  );
}

function CardText({ title, body, tone }: { title: string; body: string; tone: string }) {
  return (
    <div className="relative z-10">
      <h3 className={cn("text-[22px] leading-tight font-semibold tracking-[-0.03em]", tone)}>{title}</h3>
      <p className={cn("mt-2.5 max-w-[34ch] text-[15px] leading-6 opacity-80", tone)}>{body}</p>
    </div>
  );
}

export function MomentsGrid() {
  return (
    // Each card is a hover group; the effects live in globals.css (mouse only, never with reduced motion).
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-6 lg:gap-6">
          {/* Drafts */}
          <Card delay={280} className="bg-gradient-to-b from-[#fde3ef] to-[#f9bcd9] lg:col-span-2">
            <CardText tone="text-[#5b1840]" title="Drafts that sound like you" body="Three variations from your own notes, in your voice. Nothing invented, ever." />
            <div aria-hidden className="relative mx-auto mt-8 w-full max-w-[250px] flex-1">
              {/* On hover: the back sheet fans out, the front lifts, and the lines rewrite themselves top to bottom. */}
              <div className="hover-fan absolute inset-x-6 top-3 h-56 rotate-[-6deg] rounded-2xl bg-white/60 shadow-sm" />
              <div className="hover-lift relative h-56 rounded-2xl bg-white p-5 shadow-lg">
                <span className="hover-write block h-2.5 w-2/3 rounded-full bg-neutral-200" style={writeDelay(0)} />
                <span className="hover-write mt-2 block h-2.5 w-1/2 rounded-full bg-neutral-200" style={writeDelay(1)} />
                {DRAFT_SECTIONS.map((section) => (
                  <div key={section.label} className="mt-4">
                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-700">
                      <span className="size-2 rounded-full bg-emerald-600" /> {section.label}
                    </p>
                    {section.bars.map(([bar, order]) => (
                      <span key={order} className={cn("hover-write mt-1.5 block h-2 rounded-full", bar)} style={writeDelay(order)} />
                    ))}
                  </div>
                ))}
              </div>
              <span className="hover-badge absolute -top-4 -right-3 flex size-12 items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-b from-amber-300 to-amber-500 shadow-md">
                <Check className="size-6 text-white" strokeWidth={3} />
              </span>
            </div>
          </Card>

          {/* Phone preview */}
          <Card delay={350} className="bg-gradient-to-b from-[#eef9d6] to-[#c6ec97] lg:col-span-2">
            <CardText tone="text-[#2b4512]" title="See it on a real phone" body="Every draft previews on an iPhone, in LinkedIn's light or dark mode, before anyone else sees it." />
            <div aria-hidden className="pointer-events-none relative mt-auto h-48 shrink-0 pt-6">
              <div className="hover-pop hover-pop-a absolute bottom-[-150px] left-[8%] -rotate-3">
                <PhonePostMockup
                  width={118}
                  name="Arjun Rao"
                  headline="CS Student · GDG Pune"
                  avatarUrl={initialsAvatar("Arjun Rao", "#3b82f6")}
                  images={[]}
                  content={"Three talks, two coffees and one idea I can't stop thinking about."}
                />
              </div>
              <div className="hover-pop hover-pop-b absolute right-[8%] bottom-[-120px] rotate-2">
                <PhonePostMockup
                  width={140}
                  name="Priya Nair"
                  headline="Frontend Engineer · Pune"
                  avatarUrl={initialsAvatar("Priya Nair", "#f59e0b")}
                  images={[]}
                  content={"I went to a design systems meetup expecting slides.\n\nI left with a better way to name our tokens."}
                />
              </div>
            </div>
          </Card>

          {/* Scheduling */}
          <Card delay={400} className="bg-gradient-to-b from-[#dff1ff] to-[#a9dbfb] lg:col-span-2">
            <CardText tone="text-[#0f3550]" title="One-click scheduling" body="Pick a time and it posts itself, even with the app closed." />
            <div aria-hidden className="mt-6 flex flex-col gap-1">
              {/* Two rows show at a time; on hover the list streams upward and loops (it's drawn twice). */}
              <div className="h-[142px] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_8%,black_88%,transparent)]">
                <div className="hover-ticker">
                  {[...SCHEDULED, ...SCHEDULED].map((row, i) => (
                    <div key={i} className="pb-2.5">
                      <div className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-sm">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={initialsAvatar(row.name, row.color)} alt="" className="size-9 shrink-0 rounded-full" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold text-neutral-900">{row.title}</span>
                          <span className="block truncate text-[11px] text-neutral-500">{row.meta}</span>
                        </span>
                        <CalendarClock className="size-4 shrink-0 text-sky-600" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="relative mt-1.5 flex items-center justify-center gap-2 rounded-xl bg-[#1d4e6b] py-3 text-[13px] font-medium text-white shadow-md">
                <Zap className="size-4 fill-current" /> Schedule post
                <MousePointer2 className="absolute right-[22%] -bottom-3 size-6 fill-white text-neutral-900" strokeWidth={1.5} />
              </div>
            </div>
          </Card>

          {/* Any moment */}
          <Card delay={440} className="bg-gradient-to-br from-[#e2dcfd] to-[#b7a7f3] lg:col-span-3 lg:flex-row lg:items-center lg:gap-6 lg:p-0">
            <div className="lg:w-[46%] lg:shrink-0 lg:py-10 lg:pl-9">
              <CardText tone="text-[#2c1d63]" title="Write about any moment" body="Meetups to promotions, a first merged PR to a demo day. If it happened, it's worth a post." />
            </div>
            <div
              aria-hidden
              className="-mr-7 mt-7 flex min-w-0 flex-1 flex-col gap-2.5 overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_40px,black_75%,transparent)] lg:mt-0 lg:mr-0 lg:pl-10"
            >
              {/* Each row loops on hover, alternating left and right; its chips are drawn twice so the loop is seamless. */}
              {MOMENT_ROWS.map((row, i) => (
                <div key={i} className={cn("flex", ROW_OFFSETS[i])}>
                  <div
                    className={cn("flex w-max", i % 2 === 0 ? "hover-chips-left" : "hover-chips-right")}
                    style={{ "--chips-duration": `${ROW_DURATIONS[i]}s` } as React.CSSProperties}
                  >
                    {[0, 1].map((copy) => (
                      <div key={copy} className="flex shrink-0 gap-2 pr-2 whitespace-nowrap">
                        {row.map((chip) => (
                          <span key={chip} className="shrink-0 rounded-full bg-white px-3.5 py-2 text-[13px] font-medium text-neutral-900 shadow-sm">
                            {chip}
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Checks */}
          <Card delay={480} className="bg-gradient-to-b from-[#ddf7de] to-[#9fe6a6] lg:col-span-3 lg:flex-row lg:items-center lg:gap-6">
            <div className="lg:w-1/2 lg:pl-2">
              <CardText tone="text-[#12401c]" title="Checked before it goes out" body="Every post is checked for the things that cost you reach, and you confirm before anything is published." />
            </div>
            <div aria-hidden className="relative mx-auto mt-8 w-full max-w-[230px] lg:mt-0">
              <div className="absolute inset-x-3 -top-3 h-full rotate-[5deg] rounded-xl bg-white/60" />
              {/* Receipt with a torn, zigzag bottom edge */}
              <div className="relative rounded-t-xl bg-white px-5 pt-5 pb-7 shadow-lg [mask-image:linear-gradient(-45deg,transparent_6px,black_6px),linear-gradient(45deg,transparent_6px,black_6px)] [mask-position:bottom_left,bottom_left] [mask-repeat:repeat-x] [mask-size:12px_100%] [-webkit-mask-composite:source-in] [mask-composite:intersect]">
                <span className="block h-2.5 w-3/4 rounded-full bg-neutral-200" />
                <span className="mt-2 block h-2.5 w-1/2 rounded-full bg-neutral-200" />
                <span className="mt-5 block h-2 w-full rounded-full bg-neutral-100" />
                <span className="mt-2 block h-2 w-4/5 rounded-full bg-neutral-100" />
                <div className="mt-5 flex items-end gap-3">
                  <span className="text-3xl leading-none font-bold text-emerald-600">✓</span>
                  <ul className="flex flex-col gap-1 text-[10px] text-neutral-600">
                    {["Hook before “…more”", "Under 3,000 characters", "Nothing invented"].map((item) => (
                      <li key={item} className="flex items-center gap-1">
                        <Check className="size-3 text-emerald-600" strokeWidth={3} /> {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              {/* Magnifying glass */}
              {/* Sideways and up-down are separate smooth waves, so the sweep flows instead of stopping at points. */}
              <div className="hover-search-x absolute top-3 -right-9">
                <div className="hover-search-y">
                  <svg viewBox="0 0 100 100" className="size-28">
                    <line x1="64" y1="64" x2="88" y2="88" stroke="#2563eb" strokeWidth="11" strokeLinecap="round" />
                    <circle cx="42" cy="42" r="30" fill="rgba(0,0,0,0.12)" />
                    <circle cx="42" cy="42" r="28" fill="rgba(255,255,255,0.35)" stroke="#262626" strokeWidth="6" />
                  </svg>
                </div>
              </div>
            </div>
          </Card>
    </div>
  );
}
