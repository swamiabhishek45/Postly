"use client";

import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Sparkles, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { LinkedInPreview } from "@/components/preview/linkedin-preview";
import { cn } from "@/lib/utils";
import { CLICHE_OPENERS } from "@/lib/content/quality";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/components/providers/app-provider";
import { ChoiceGroup } from "@/components/forms/choice-group";
import { Field } from "@/components/forms/field";
import { TagInput } from "@/components/forms/tag-input";
import { errorMessage } from "@/lib/api/client";
import { compressImage } from "@/lib/images";
import { MAX_VOICE_SAMPLES, userSettingsSchema, VOICE_SAMPLE_MAX } from "@/lib/validations/draft";
import {
  LANGUAGE_LABELS,
  LANGUAGES,
  POST_LENGTH_LABELS,
  POST_LENGTHS,
  TONE_LABELS,
  TONES,
  WRITING_STYLE_LABELS,
  WRITING_STYLES,
} from "@/lib/validations/post-form";
import type { UserSettings } from "@/types";

/** Words that make a post read as machine-written; one click adds them to the avoid list. */
const AI_TELLS = ["delighted", "game-changer", "synergy", "leverage", "unlock", "deep dive", "a testament to", "humbled", "journey", "excited to share"];

const PREVIEW_POST =
  "Spent Saturday at a community meetup and came away with one idea I keep coming back to: ship the boring version first.\n\nThis is how your name and headline will look on every preview.";

export const SETTINGS_SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "voice", label: "Your voice" },
  { id: "goal", label: "Weekly goal" },
  { id: "defaults", label: "Writing defaults" },
  { id: "linkedin", label: "LinkedIn" },
] as const;

function SettingsCard({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 rounded-[24px] bg-muted/60 p-1.5 ring-1 ring-black/[0.03] dark:bg-muted/40 dark:ring-white/5">
      <header className="px-3.5 pt-2.5 pb-3">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </header>
      <div className="grid grid-cols-1 gap-5 rounded-[18px] bg-card px-4 py-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/5 sm:px-5 dark:ring-white/5">
        {children}
      </div>
    </section>
  );
}

export function SettingsForm() {
  const { store, settings, settingsLoaded, linkedin } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);

  const form = useForm<UserSettings>({ resolver: zodResolver(userSettingsSchema), defaultValues: settings });
  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = form;

  useEffect(() => {
    if (settingsLoaded) reset(settings);
  }, [settingsLoaded, settings, reset]);

  const avatarUrl = watch("avatarUrl");
  const displayName = watch("displayName");
  const headline = watch("headline");
  const weeklyGoal = watch("defaults.weeklyGoal");

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const saved = await store.saveSettings(values);
      reset(saved);
      toast.success("Settings saved");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <SettingsCard id="profile" title="Profile" description="How you appear on every preview. Falls back to your connected LinkedIn profile.">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="size-14 rounded-full border object-cover" />
          ) : (
            <div className="size-14 rounded-full border bg-muted" />
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload /> Upload photo
            </Button>
            {avatarUrl ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setValue("avatarUrl", "", { shouldDirty: true })}>
                <X /> Remove
              </Button>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  const image = await compressImage(file, 256, 0.85);
                  setValue("avatarUrl", image.dataUrl, { shouldDirty: true, shouldValidate: true });
                } catch (error) {
                  toast.error(errorMessage(error));
                }
              }}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Display name" htmlFor="displayName" error={errors.displayName?.message}>
            <Input id="displayName" placeholder="Your name" {...register("displayName")} />
          </Field>
          <Field label="Headline" htmlFor="headline" error={errors.headline?.message}>
            <Input id="headline" placeholder="e.g. Frontend Engineer · Community builder" {...register("headline")} />
          </Field>
        </div>
        </div>
        <div className="li-light overflow-hidden rounded-[14px] bg-[var(--li-canvas)] p-2.5" aria-label="Live preview">
          <LinkedInPreview
            content={PREVIEW_POST}
            name={displayName || linkedin?.profile?.name || "Your name"}
            headline={headline || "Your headline"}
            avatarUrl={avatarUrl || linkedin?.profile?.picture}
            images={[]}
            device="mobile"
          />
        </div>
        </div>
      </SettingsCard>

      <SettingsCard
        id="voice"
        title="Your voice"
        description="Paste up to three posts you wrote yourself. The AI copies your rhythm and habits, never your facts."
      >
        <Controller
          control={control}
          name="defaults.voiceSamples"
          render={({ field }) => {
            const samples = field.value ?? [];
            const update = (next: string[]) => field.onChange(next);
            return (
              <div className="flex flex-col gap-3">
                {samples.map((sample, i) => (
                  <div key={i} className="relative">
                    <Textarea
                      value={sample}
                      onChange={(e) => update(samples.map((s, j) => (j === i ? e.target.value : s)))}
                      rows={4}
                      maxLength={VOICE_SAMPLE_MAX}
                      placeholder="Paste a post you're proud of: the way you really write."
                      aria-label={`Voice sample ${i + 1}`}
                      className="min-h-24 pr-10 text-[13px] leading-5"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="absolute top-1.5 right-1.5"
                      aria-label={`Remove sample ${i + 1}`}
                      onClick={() => update(samples.filter((_, j) => j !== i))}
                    >
                      <X />
                    </Button>
                    <span className="pointer-events-none absolute right-3 bottom-2 text-[11px] text-muted-foreground tabular-nums">
                      {sample.length}/{VOICE_SAMPLE_MAX}
                    </span>
                  </div>
                ))}
                {samples.length < MAX_VOICE_SAMPLES ? (
                  <button
                    type="button"
                    onClick={() => update([...samples, ""])}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                  >
                    <Plus className="size-4" /> {samples.length ? "Add another sample" : "Add a post you wrote"}
                  </button>
                ) : null}
                {errors.defaults?.voiceSamples ? (
                  <p className="text-xs text-destructive">{errors.defaults.voiceSamples.message ?? "Check your samples."}</p>
                ) : null}
              </div>
            );
          }}
        />
      </SettingsCard>

      <SettingsCard id="goal" title="Weekly goal" description="How many posts a week feels right. Home tracks it, with a streak for every week you post.">
        <Controller
          control={control}
          name="defaults.weeklyGoal"
          render={({ field }) => (
            <div role="radiogroup" aria-label="Posts per week" className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 7].map((n, i) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={field.value === n}
                  onClick={() => field.onChange(n)}
                  className={cn(
                    "flex size-14 flex-col items-center justify-center rounded-[16px] text-lg font-semibold tabular-nums transition-[transform,background-color,color] duration-300 ease-[var(--ease-pop)]",
                    field.value === n ? "scale-105 bg-[#378fe9] text-white shadow-md" : "bg-muted/70 text-foreground/70 hover:bg-muted",
                  )}
                  style={field.value === n ? { rotate: `${i % 2 ? 5 : -5}deg` } : undefined}
                >
                  {n}
                  <span className="text-[9px] font-medium opacity-70">/ week</span>
                </button>
              ))}
            </div>
          )}
        />
        <p className="text-xs text-muted-foreground">
          {weeklyGoal === 1
            ? "Once a week keeps you visible without pressure."
            : weeklyGoal <= 3
              ? `${weeklyGoal} a week is a strong, sustainable pace.`
              : `${weeklyGoal} a week is ambitious. Capture moments as they happen so you never run dry.`}
        </p>
      </SettingsCard>

      <SettingsCard id="defaults" title="Writing defaults" description="Applied to every new post. You can still change them per post.">
        <Field label="Preferred writing style">
          <Controller
            control={control}
            name="defaults.style"
            render={({ field }) => (
              <ChoiceGroup label="Preferred writing style" value={field.value} onChange={field.onChange} options={WRITING_STYLES.map((v) => ({ value: v, label: WRITING_STYLE_LABELS[v] }))} />
            )}
          />
        </Field>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Default post length">
            <Controller
              control={control}
              name="defaults.length"
              render={({ field }) => (
                <ChoiceGroup label="Default post length" value={field.value} onChange={field.onChange} options={POST_LENGTHS.map((v) => ({ value: v, label: POST_LENGTH_LABELS[v] }))} />
              )}
            />
          </Field>
          <Field label="Default language" htmlFor="defaults-language">
            <Controller
              control={control}
              name="defaults.language"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="defaults-language" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map((l) => (
                      <SelectItem key={l} value={l}>
                        {LANGUAGE_LABELS[l]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        </div>
        <Field label="Default tone">
          <Controller
            control={control}
            name="defaults.tone"
            render={({ field }) => (
              <ChoiceGroup label="Default tone" value={field.value} onChange={field.onChange} options={TONES.map((v) => ({ value: v, label: TONE_LABELS[v] }))} />
            )}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              ["defaults.hashtags", "Hashtags", "Suggest hashtags by default"],
              ["defaults.emojis", "Emojis", "Allow a few emojis by default"],
            ] as const
          ).map(([name, title, hint]) => (
            <Controller
              key={name}
              control={control}
              name={name}
              render={({ field }) => (
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-3.5 py-3">
                  <span>
                    <span className="block text-[13px] font-medium">{title}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                  <Switch checked={field.value} onCheckedChange={field.onChange} aria-label={hint} />
                </label>
              )}
            />
          ))}
        </div>
        <Field
          label="Words or phrases to avoid"
          htmlFor="avoid"
          hint="The AI is told never to use these, and the editor flags them."
          error={errors.defaults?.avoidPhrases?.message}
        >
          <Controller
            control={control}
            name="defaults.avoidPhrases"
            render={({ field }) => (
              <div className="flex flex-col gap-2">
                <TagInput id="avoid" value={field.value} onChange={field.onChange} max={40} maxLength={60} placeholder="e.g. synergy, humbled, game-changer" />
                {AI_TELLS.some((t) => !field.value.includes(t)) ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="self-start text-muted-foreground"
                    onClick={() => field.onChange([...new Set([...field.value, ...AI_TELLS])].slice(0, 40))}
                  >
                    <Sparkles /> Add common AI giveaways
                  </Button>
                ) : null}
              </div>
            )}
          />
        </Field>
        <p className="-mt-2 text-xs text-muted-foreground">
          Openers like {CLICHE_OPENERS.slice(0, 2).map((c) => `“${c}”`).join(" and ")} are always flagged.
        </p>
      </SettingsCard>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-1 lg:bottom-0 flex items-center justify-end gap-3 bg-background/90 px-1 py-3 backdrop-blur">
        {isDirty ? <span className="text-xs text-muted-foreground">Unsaved changes</span> : null}
        <Button type="button" variant="ghost" onClick={() => reset(settings)} disabled={!isDirty || saving}>
          Discard
        </Button>
        <ActionButton type="submit" busy={saving} busyLabel="Saving…" disabled={!isDirty && !saving}>
          Save settings
        </ActionButton>
      </div>
    </form>
  );
}
