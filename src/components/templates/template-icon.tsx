import { BookOpen, Calendar, Camera, Code2, Columns2, Flag, Handshake, Heart, Lightbulb, ListOrdered, MessageSquareQuote, Mic, Rocket, Trophy, Users } from "lucide-react";
import type { PostTemplate } from "@/lib/templates";

const ICONS: Record<PostTemplate["icon"], React.ComponentType<{ className?: string }>> = {
  calendar: Calendar,
  code: Code2,
  trophy: Trophy,
  users: Users,
  mic: Mic,
  heart: Heart,
  rocket: Rocket,
  book: BookOpen,
  handshake: Handshake,
  flag: Flag,
  lightbulb: Lightbulb,
  list: ListOrdered,
  split: Columns2,
  camera: Camera,
  message: MessageSquareQuote,
};

export function TemplateIcon({ icon, className }: { icon: PostTemplate["icon"]; className?: string }) {
  const Icon = ICONS[icon];
  return <Icon className={className} aria-hidden />;
}
