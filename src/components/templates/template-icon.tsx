import { BookOpen, Calendar, Code2, Flag, Handshake, Heart, Mic, Rocket, Trophy, Users } from "lucide-react";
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
};

export function TemplateIcon({ icon, className }: { icon: PostTemplate["icon"]; className?: string }) {
  const Icon = ICONS[icon];
  return <Icon className={className} aria-hidden />;
}
