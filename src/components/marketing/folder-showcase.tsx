"use client";

import { MotionConfig } from "motion/react";
import { Folder } from "@/components/ui/folder-component";
import { PhonePostMockup } from "@/components/preview/post-preview";
import { cn } from "@/lib/utils";
import { Reveal } from "./motion";

/** Demo people and posts. Fictional, written for the showcase. */
interface DemoPost {
  name: string;
  headline: string;
  color: string;
  content: string;
}

const FOLDERS: { label: string; posts: [DemoPost, DemoPost, DemoPost] }[] = [
  {
    label: "Event recaps",
    posts: [
      {
        name: "Priya Nair",
        headline: "Frontend Engineer · Pune",
        color: "#f59e0b",
        content:
          "I went to a design systems meetup expecting slides.\n\nI left with a better way to name our tokens, and two people to ask when I get stuck.",
      },
      {
        name: "Arjun Rao",
        headline: "CS Student · GDG Pune",
        color: "#3b82f6",
        content:
          "Three talks, two coffees and one idea I can't stop thinking about.\n\nThe best session at DevFest wasn't the keynote. It was a 10-minute lightning talk on caching.",
      },
      {
        name: "Meera Iyer",
        headline: "Product Designer",
        color: "#ec4899",
        content:
          "The best part of the conference wasn't on stage.\n\nIt was the hallway, where a stranger fixed my onboarding flow on a napkin.",
      },
    ],
  },
  {
    label: "Hackathons & wins",
    posts: [
      {
        name: "Kabir Shah",
        headline: "Backend Developer",
        color: "#10b981",
        content:
          "48 hours. 3 teammates. 1 working demo.\n\nWe didn't sleep much, but we shipped a payments flow that actually survived the judges.",
      },
      {
        name: "Ananya Das",
        headline: "ML Engineer",
        color: "#8b5cf6",
        content:
          "We didn't win. We shipped anyway.\n\nHere's what 36 hours of building a model with a team I met on Friday taught me.",
      },
      {
        name: "Rohan Kulkarni",
        headline: "Open source contributor",
        color: "#ef4444",
        content:
          "My first pull request got merged today.\n\nIt was a two-line fix. It took me three weeks to be brave enough to open it.",
      },
    ],
  },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** A round initials avatar as an image URL, so the post preview can use it like a profile photo. */
function avatarUrl(name: string, color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${color}"/><text x="48" y="60" text-anchor="middle" font-family="system-ui, sans-serif" font-size="36" font-weight="600" fill="#fff">${initials(name)}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Overlapping avatar badges on the folder's front, like the people inside it. */
function Badges({ posts }: { posts: DemoPost[] }) {
  return (
    <div className="absolute bottom-5 left-5 flex">
      {posts.map((post, i) => (
        <span
          key={post.name}
          className={cn("flex size-11 items-center justify-center rounded-full ring-[3px] ring-white shadow-sm", i > 0 && "-ml-2.5")}
          style={{ background: post.color }}
        >
          <span className="text-[13px] font-semibold text-white">{initials(post.name)}</span>
        </span>
      ))}
    </div>
  );
}

const PHONE_WIDTH = 132;

export function FolderShowcase() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid grid-cols-1 gap-x-10 gap-y-14 md:grid-cols-2">
        {FOLDERS.map((folder, i) => (
          <Reveal as="figure" key={folder.label} delay={300 + i * 80} rise={24} className="flex flex-col items-center gap-6">
            {/* The folder is drawn at 321 × 270 and scaled up on wider screens; the height leaves room for the opened phones. */}
            <div className="flex h-[390px] w-full items-end justify-center lg:h-[480px]">
              <div className="origin-bottom lg:scale-[1.25]">
                <Folder
                  color="paper"
                  openLift={0.55}
                  label={`${folder.label}: three example LinkedIn posts. Hover or tap to open.`}
                  items={folder.posts.map((post) => (
                    <div key={post.name} aria-hidden className="pointer-events-none drop-shadow-xl">
                      <PhonePostMockup
                        width={PHONE_WIDTH}
                        content={post.content}
                        name={post.name}
                        headline={post.headline}
                        avatarUrl={avatarUrl(post.name, post.color)}
                        images={[]}
                      />
                    </div>
                  ))}
                  flapContent={<Badges posts={folder.posts} />}
                />
              </div>
            </div>
            <figcaption className="text-2xl font-semibold tracking-[-0.03em] text-foreground/80">{folder.label}</figcaption>
          </Reveal>
        ))}
      </div>
    </MotionConfig>
  );
}
