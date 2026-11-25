import type { Metadata } from "next";
import { Landing } from "@/components/marketing/landing";

export const metadata: Metadata = {
  title: { absolute: "Content Studio: honest LinkedIn posts, carousels and scheduling" },
  description:
    "Turn real experiences into LinkedIn posts in your voice. Three drafts, carousels from any post, photos and scheduling. Nothing invented.",
};

export default function Home() {
  return <Landing />;
}
