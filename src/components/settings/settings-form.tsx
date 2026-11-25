"use client";

import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/components/providers/app-provider";
import { ChoiceGroup } from "@/components/forms/choice-group";
import { Field } from "@/components/forms/field";
import { TagInput } from "@/components/forms/tag-input";
import { errorMessage } from "@/lib/api/client";
import { compressImage } from "@/lib/images";
import { userSettingsSchema } from "@/lib/validations/draft";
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

function SettingsCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card">
      <header className="border-b px-5 py-4 sm:px-6">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </header>
      <div className="grid grid-cols-1 gap-5 px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

export function SettingsForm() {
  const { store, settings, settingsLoaded, setSettings } = useApp();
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

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const saved = await store.saveSettings(values);
      setSettings(saved);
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
      <SettingsCard title="Profile" description="Used for the LinkedIn preview. Falls back to your connected LinkedIn profile.">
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
      </SettingsCard>

      <SettingsCard title="Writing defaults" description="Applied to every new post. You can still change them per post.">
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
              <TagInput id="avoid" value={field.value} onChange={field.onChange} max={40} maxLength={60} placeholder="e.g. synergy, humbled, game-changer" />
            )}
          />
        </Field>
      </SettingsCard>

      <div className="sticky bottom-0 -mx-1 flex items-center justify-end gap-3 bg-background/90 px-1 py-3 backdrop-blur">
        {isDirty ? <span className="text-xs text-muted-foreground">Unsaved changes</span> : null}
        <Button type="button" variant="ghost" onClick={() => reset(settings)} disabled={!isDirty || saving}>
          Discard
        </Button>
        <Button type="submit" disabled={!isDirty || saving}>
          {saving ? <Loader2 className="animate-spin" /> : null}
          Save settings
        </Button>
      </div>
    </form>
  );
}
