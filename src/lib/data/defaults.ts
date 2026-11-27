import { DEFAULT_PREFERENCES } from "@/lib/validations/post-form";
import type { UserSettings, WritingDefaults } from "@/types";

export const DEFAULT_WRITING: WritingDefaults = {
  style: DEFAULT_PREFERENCES.style,
  length: DEFAULT_PREFERENCES.length,
  tone: DEFAULT_PREFERENCES.tone,
  hashtags: DEFAULT_PREFERENCES.hashtags,
  emojis: DEFAULT_PREFERENCES.emojis,
  language: DEFAULT_PREFERENCES.language,
  avoidPhrases: [],
  weeklyGoal: 2,
  voiceSamples: [],
};

export const DEFAULT_SETTINGS: UserSettings = {
  displayName: "",
  headline: "",
  avatarUrl: "",
  defaults: DEFAULT_WRITING,
};

export function draftTitle(eventName: string) {
  const name = eventName.trim();
  return name ? name : "Untitled draft";
}
