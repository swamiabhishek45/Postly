import type { EventType, PostPreferences } from "@/lib/validations/post-form";

/**
 * Templates preconfigure the form: event type, writing preferences, guiding
 * placeholders and an AI instruction. They never prefill the user's experience,
 * because the post must only contain what actually happened.
 */
export interface PostTemplate {
  slug: string;
  name: string;
  description: string;
  icon:
    | "calendar"
    | "code"
    | "trophy"
    | "users"
    | "mic"
    | "heart"
    | "rocket"
    | "book"
    | "handshake"
    | "flag"
    | "lightbulb"
    | "list"
    | "split"
    | "camera"
    | "message";
  eventType: EventType;
  preferences: Partial<PostPreferences>;
  /** Added to "Additional instructions" so the AI knows the angle. */
  instructions: string;
  hints: {
    eventName: string;
    whatHappened: string;
    learnings: string;
    memorable: string;
    highlight: string;
  };
}

export const TEMPLATES: PostTemplate[] = [
  {
    slug: "event-recap",
    name: "Event Recap",
    description: "A clear summary of an event you attended and what you took away.",
    icon: "calendar",
    eventType: "meetup",
    preferences: { style: "friendly", tone: "professional", length: "medium" },
    instructions: "Frame this as a recap: what the event was, the most useful parts, and one takeaway.",
    hints: {
      eventName: "e.g. Cafe Compute",
      whatHappened: "Which sessions did you attend? What stood out about the format or the crowd?",
      learnings: "One or two ideas you'll actually use.",
      memorable: "A conversation or moment you keep thinking about.",
      highlight: "e.g. Lightning talk on edge caching",
    },
  },
  {
    slug: "hackathon-experience",
    name: "Hackathon Experience",
    description: "What you built, how the team worked, and what you learned under pressure.",
    icon: "code",
    eventType: "hackathon",
    preferences: { style: "storytelling", tone: "technical", length: "medium" },
    instructions: "Focus on the problem we chose, what we built and the tech involved. Credit teammates. Do not imply we won.",
    hints: {
      eventName: "e.g. HackPune 2026",
      whatHappened: "The problem you picked, what you built, the stack, and how the hours went.",
      learnings: "Technical or teamwork lessons from building fast.",
      memorable: "The 3 a.m. bug, the pivot, the demo moment.",
      highlight: "e.g. Shipped a working demo in 24 hours",
    },
  },
  {
    slug: "hackathon-win",
    name: "Hackathon Win",
    description: "Share a win with gratitude, credit the team, and explain what you built.",
    icon: "trophy",
    eventType: "hackathon",
    preferences: { style: "excited", tone: "personal", length: "medium" },
    instructions:
      "This is a win announcement. State the placement exactly as I described it, credit every teammate, and keep the focus on what we built and learned rather than bragging.",
    hints: {
      eventName: "e.g. Smart India Hackathon",
      whatHappened: "What you won (exact placement or prize), what you built and who was on the team.",
      learnings: "What made the difference for your team?",
      memorable: "The moment results were announced, or feedback from judges.",
      highlight: "e.g. 1st place in the FinTech track",
    },
  },
  {
    slug: "community-meetup",
    name: "Community Meetup",
    description: "Celebrate the people, organisers and conversations at a community event.",
    icon: "users",
    eventType: "community",
    preferences: { style: "casual", tone: "community", length: "short" },
    instructions: "Put the community and organisers first. Keep it warm and inclusive.",
    hints: {
      eventName: "e.g. React Pune Meetup #14",
      whatHappened: "What happened, who showed up, what the vibe was like.",
      learnings: "Anything you picked up from talks or conversations.",
      memorable: "A great conversation or a moment that made you smile.",
      highlight: "e.g. 80+ developers on a Saturday morning",
    },
  },
  {
    slug: "conference-experience",
    name: "Conference Experience",
    description: "Talks, takeaways and connections from a conference.",
    icon: "mic",
    eventType: "conference",
    preferences: { style: "formal", tone: "professional", length: "long" },
    instructions: "Organise around the two or three most valuable talks or ideas. Name speakers only if I named them.",
    hints: {
      eventName: "e.g. JSConf India",
      whatHappened: "Which talks you attended and what they covered.",
      learnings: "The ideas most relevant to your work.",
      memorable: "A hallway conversation or a talk that changed your mind.",
      highlight: "e.g. Keynote on the future of the web platform",
    },
  },
  {
    slug: "volunteering",
    name: "Volunteering Experience",
    description: "What you helped with, who you served, and what it meant to you.",
    icon: "heart",
    eventType: "community",
    preferences: { style: "storytelling", tone: "personal", length: "medium" },
    instructions: "Keep the focus on the people and the cause, not on me. Stay humble and specific.",
    hints: {
      eventName: "e.g. Code for Good weekend",
      whatHappened: "What you volunteered for, what you did, and who it helped.",
      learnings: "What the experience taught you.",
      memorable: "A person or moment that stayed with you.",
      highlight: "e.g. Helped 40 students set up their first website",
    },
  },
  {
    slug: "project-launch",
    name: "Project Launch",
    description: "Introduce something you built: the problem, the solution and what's next.",
    icon: "rocket",
    eventType: "other",
    preferences: { style: "friendly", tone: "technical", length: "medium", cta: "" },
    instructions: "Structure: the problem, what I built, how it works, and what's next. Mention the CTA if provided.",
    hints: {
      eventName: "e.g. Launch of Snippetly v1",
      whatHappened: "What you built, why, and how it works. Include real numbers only if you have them.",
      learnings: "What building it taught you.",
      memorable: "The first user, the hardest bug, the moment it clicked.",
      highlight: "e.g. Open source on GitHub",
    },
  },
  {
    slug: "technical-learning",
    name: "Technical Learning",
    description: "Teach what you learned: a concept, a tool or a lesson from a bug.",
    icon: "book",
    eventType: "workshop",
    preferences: { style: "friendly", tone: "technical", length: "medium" },
    instructions: "Write it as a useful lesson for other developers: the concept, why it matters, one practical tip.",
    hints: {
      eventName: "e.g. Rust ownership workshop",
      whatHappened: "What you studied or built and how you approached it.",
      learnings: "The core concept, explained the way you'd tell a colleague.",
      memorable: "The moment it finally made sense.",
      highlight: "e.g. Rewrote a parser without a single clone()",
    },
  },
  {
    slug: "networking",
    name: "Networking Experience",
    description: "The people you met and the conversations worth sharing.",
    icon: "handshake",
    eventType: "meetup",
    preferences: { style: "friendly", tone: "community", length: "short" },
    instructions: "Centre the conversations and people. Do not invent what anyone said.",
    hints: {
      eventName: "e.g. Founders & Builders Mixer",
      whatHappened: "Where you were, who you met, what you talked about.",
      learnings: "Perspectives you picked up from others.",
      memorable: "A conversation that stood out.",
      highlight: "e.g. Met three people building in climate tech",
    },
  },
  {
    slug: "career-milestone",
    name: "Career Milestone",
    description: "A new role, promotion, certification or anniversary, shared with gratitude.",
    icon: "flag",
    eventType: "other",
    preferences: { style: "formal", tone: "personal", length: "medium" },
    instructions:
      "This is a career update. State the milestone exactly as described, thank the people I listed, and avoid 'thrilled to announce' style openings.",
    hints: {
      eventName: "e.g. Joining Acme as a Backend Engineer",
      whatHappened: "What the milestone is and how you got here.",
      learnings: "What the path taught you.",
      memorable: "Someone who helped, or a moment along the way.",
      highlight: "e.g. Completed AWS Solutions Architect certification",
    },
  },
  {
    slug: "lessons-learned",
    name: "Lessons Learned",
    description: "Three to five takeaways from something you did, each tied to the moment that taught it.",
    icon: "lightbulb",
    eventType: "other",
    preferences: { style: "friendly", tone: "personal", length: "medium", format: "lessons" },
    instructions: "Number the lessons. Each one must come from something I actually experienced, not general advice.",
    hints: {
      eventName: "e.g. My first month mentoring at a bootcamp",
      whatHappened: "What you did, and the moments where you learned something.",
      learnings: "The lessons, roughly. The AI tightens the wording, not the meaning.",
      memorable: "The moment one of those lessons really landed.",
      highlight: "e.g. Ran 6 code reviews for first-time contributors",
    },
  },
  {
    slug: "how-i-did-it",
    name: "How I Did It",
    description: "The practical steps behind something you built, organised or learned, so others can follow.",
    icon: "list",
    eventType: "workshop",
    preferences: { style: "friendly", tone: "technical", length: "long", format: "how-to" },
    instructions: "Write it as steps someone else could follow, based only on what I did. Mention tools exactly as I named them.",
    hints: {
      eventName: "e.g. Setting up our college's first open-source club",
      whatHappened: "The steps you actually took, in order, including what didn't work.",
      learnings: "What you'd tell someone starting the same thing.",
      memorable: "The step that took longest, or surprised you.",
      highlight: "e.g. Went from 0 to 40 members in a semester",
    },
  },
  {
    slug: "do-this-not-that",
    name: "Do This, Not That",
    description: "Contrast what worked with what didn't, straight from your own experience.",
    icon: "split",
    eventType: "other",
    preferences: { style: "casual", tone: "professional", length: "medium", format: "do-dont" },
    instructions: "Organise the post as clear contrasts. Only use mistakes and fixes I describe.",
    hints: {
      eventName: "e.g. Pitching at a startup demo day",
      whatHappened: "What you tried, what fell flat, and what you changed.",
      learnings: "The contrasts: instead of X, do Y.",
      memorable: "The moment you realised the first approach wasn't working.",
      highlight: "e.g. Cut the pitch deck from 18 slides to 7",
    },
  },
  {
    slug: "behind-the-scenes",
    name: "Behind the Scenes",
    description: "How an event, launch or project really came together, and who made it happen.",
    icon: "camera",
    eventType: "community",
    preferences: { style: "storytelling", tone: "community", length: "medium", format: "behind-scenes" },
    instructions: "Show the preparation and the people behind it. Keep the credit accurate to what I describe.",
    hints: {
      eventName: "e.g. Organising DevFest Pune",
      whatHappened: "The prep, the hiccups, the last-minute saves.",
      learnings: "What running it taught you.",
      memorable: "The scramble or small win nobody in the audience saw.",
      highlight: "e.g. 12 volunteers, 3 weeks of planning",
    },
  },
  {
    slug: "my-take",
    name: "My Take",
    description: "A clear opinion on a talk, trend or tool, backed by what you saw firsthand.",
    icon: "message",
    eventType: "conference",
    preferences: { style: "formal", tone: "professional", length: "medium", format: "opinion" },
    instructions: "State my point of view clearly and back it with what I observed. No invented statistics.",
    hints: {
      eventName: "e.g. The AI panel at JSConf India",
      whatHappened: "What was said or shown, and where you agree or disagree.",
      learnings: "Your position, in a sentence or two.",
      memorable: "The line or demo that made you think.",
      highlight: "e.g. Panel on AI pair-programming",
    },
  },
];

export function getTemplate(slug: string | null | undefined) {
  return TEMPLATES.find((t) => t.slug === slug);
}
