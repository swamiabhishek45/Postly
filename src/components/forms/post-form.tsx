"use client";

import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PostTemplate } from "@/lib/templates";
import {
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  LANGUAGE_LABELS,
  LANGUAGES,
  POST_FORMAT_HINTS,
  POST_FORMAT_LABELS,
  POST_FORMATS,
  POST_LENGTH_LABELS,
  POST_LENGTHS,
  TONE_LABELS,
  TONES,
  WRITING_STYLE_LABELS,
  WRITING_STYLES,
  type PostFormValues,
} from "@/lib/validations/post-form";
import type { EventImage } from "@/types";
import { ChoiceGroup } from "./choice-group";
import { DatePicker } from "./date-picker";
import { Field, FormSection } from "./field";
import { ImageUploader } from "./image-uploader";
import { ListInput } from "./list-input";
import { TagInput } from "./tag-input";

export const FORM_SECTIONS = [
  { id: "event", label: "Event" },
  { id: "people", label: "People" },
  { id: "experience", label: "Experience" },
  { id: "preferences", label: "Preferences" },
  { id: "photos", label: "Photos" },
] as const;

function CharHint({ value, max, children }: { value: string; max: number; children?: React.ReactNode }) {
  const length = value?.length ?? 0;
  return (
    <span className="flex justify-between gap-4">
      <span>{children}</span>
      <span className={length > max ? "text-destructive" : "tabular-nums"}>
        {length > max * 0.8 ? `${length}/${max}` : null}
      </span>
    </span>
  );
}

export function PostForm({
  form,
  images,
  onImagesChange,
  template,
}: {
  form: UseFormReturn<PostFormValues>;
  images: EventImage[];
  onImagesChange: (images: EventImage[]) => void;
  template?: PostTemplate;
}) {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = form;
  const hints = template?.hints;
  const format = useWatch({ control, name: "preferences.format" }) ?? "auto";
  const [description, whatHappened, learnings, personal, memorable, instructions] = watch([
    "event.description",
    "experience.whatHappened",
    "experience.learnings",
    "experience.personal",
    "experience.memorable",
    "experience.instructions",
  ]);

  return (
    <div className="flex flex-col gap-5">
      <FormSection id="event" step="A" title="Event information" description="The basics of where you were.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Event name" htmlFor="event-name" error={errors.event?.name?.message}>
            <Input
              id="event-name"
              placeholder={hints?.eventName ?? "e.g. Cafe Compute"}
              aria-invalid={errors.event?.name ? true : undefined}
              {...register("event.name")}
            />
          </Field>
          <Field label="Event type" htmlFor="event-type" error={errors.event?.type?.message}>
            <Controller
              control={control}
              name="event.type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="event-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {EVENT_TYPE_LABELS[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field label="Location" htmlFor="event-location" optional error={errors.event?.location?.message}>
            <Input id="event-location" placeholder="e.g. Pune, India" {...register("event.location")} />
          </Field>
          <Field label="Date" htmlFor="event-date" optional error={errors.event?.date?.message}>
            <Controller
              control={control}
              name="event.date"
              render={({ field }) => <DatePicker id="event-date" value={field.value} onChange={field.onChange} />}
            />
          </Field>
        </div>
        <Field
          label="What was the event about?"
          htmlFor="event-description"
          optional
          error={errors.event?.description?.message}
          hint={<CharHint value={description} max={2000}>The theme, format or purpose of the event.</CharHint>}
        >
          <Textarea
            id="event-description"
            rows={3}
            placeholder="e.g. A monthly evening meetup where developers demo side projects over coffee."
            {...register("event.description")}
          />
        </Field>
      </FormSection>

      <FormSection id="people" step="B" title="People & mentions" description="Names are written as plain text in your post.">
        <div className="flex gap-2.5 rounded-lg bg-muted/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <p>
            Names won&apos;t become clickable @mentions: LinkedIn only allows that with verified member IDs. After
            publishing, you can tag people from LinkedIn by editing the post.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Special thanks to" htmlFor="people-thanks" optional hint="People you want to thank. Press Enter after each name.">
            <Controller
              control={control}
              name="people.thanks"
              render={({ field }) => (
                <TagInput id="people-thanks" value={field.value} onChange={field.onChange} placeholder="e.g. Aman, Aditya" ariaDescribedBy="people-thanks-hint" />
              )}
            />
          </Field>
          <Field label="People to mention" htmlFor="people-mentions" optional hint="People you met or want to reference.">
            <Controller
              control={control}
              name="people.mentions"
              render={({ field }) => (
                <TagInput id="people-mentions" value={field.value} onChange={field.onChange} placeholder="e.g. Chentan, Anvani" ariaDescribedBy="people-mentions-hint" />
              )}
            />
          </Field>
          <Field label="Organizations" htmlFor="people-orgs" optional hint="Organisers, sponsors or communities.">
            <Controller
              control={control}
              name="people.organizations"
              render={({ field }) => (
                <TagInput id="people-orgs" value={field.value} onChange={field.onChange} max={15} placeholder="e.g. GDG Pune" ariaDescribedBy="people-orgs-hint" />
              )}
            />
          </Field>
          <Field
            label="LinkedIn profile URLs"
            htmlFor="people-urls"
            optional
            hint="Saved with your draft for tagging later. Not sent to the AI."
            error={typeof errors.people?.profileUrls?.message === "string" ? errors.people.profileUrls.message : undefined}
          >
            <Controller
              control={control}
              name="people.profileUrls"
              render={({ field }) => (
                <ListInput
                  id="people-urls"
                  type="url"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="https://www.linkedin.com/in/…"
                  addLabel="Add profile URL"
                  maxLength={300}
                  itemErrors={Array.isArray(errors.people?.profileUrls) ? errors.people.profileUrls.map((e) => e?.message) : undefined}
                />
              )}
            />
          </Field>
        </div>
      </FormSection>

      <FormSection
        id="experience"
        step="C"
        title="Experience & content"
        description="The more specific you are, the more it will sound like you. The AI only uses what you write here."
      >
        <Field
          label="What happened?"
          htmlFor="exp-what"
          error={errors.experience?.whatHappened?.message}
          hint={<CharHint value={whatHappened} max={4000}>Describe your actual experience in your own words. Bullet points are fine.</CharHint>}
        >
          <Textarea
            id="exp-what"
            rows={6}
            placeholder={hints?.whatHappened ?? "What did you do there? Which sessions, conversations or activities stood out?"}
            aria-invalid={errors.experience?.whatHappened ? true : undefined}
            {...register("experience.whatHappened")}
          />
        </Field>
        <Field label="Event highlights" htmlFor="exp-highlights" optional hint="Short, concrete highlights. Press Enter to add each one.">
          <Controller
            control={control}
            name="experience.highlights"
            render={({ field }) => (
              <ListInput
                id="exp-highlights"
                value={field.value}
                onChange={field.onChange}
                placeholder={hints?.highlight ?? "e.g. Live demo of an open-source vector database"}
                addLabel="Add highlight"
              />
            )}
          />
        </Field>
        <Field
          label="Key learnings"
          htmlFor="exp-learnings"
          optional
          error={errors.experience?.learnings?.message}
          hint={<CharHint value={learnings} max={3000} />}
        >
          <Textarea id="exp-learnings" rows={4} placeholder={hints?.learnings ?? "What did you learn? What will you do differently?"} {...register("experience.learnings")} />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field
            label="Personal experience"
            htmlFor="exp-personal"
            optional
            error={errors.experience?.personal?.message}
            hint={<CharHint value={personal} max={2000}>How did you feel? What did you enjoy?</CharHint>}
          >
            <Textarea id="exp-personal" rows={4} placeholder="e.g. Nervous before my first demo, but the crowd was incredibly supportive." {...register("experience.personal")} />
          </Field>
          <Field
            label="Memorable moments"
            htmlFor="exp-memorable"
            optional
            error={errors.experience?.memorable?.message}
            hint={<CharHint value={memorable} max={2000}>Interactions or moments worth retelling.</CharHint>}
          >
            <Textarea id="exp-memorable" rows={4} placeholder={hints?.memorable ?? "A conversation, a surprise, a moment that made you laugh."} {...register("experience.memorable")} />
          </Field>
        </div>
        <Field
          label="Additional instructions"
          htmlFor="exp-instructions"
          optional
          error={errors.experience?.instructions?.message}
          hint={<CharHint value={instructions} max={1000}>Anything to include or avoid, e.g. &quot;Don&apos;t mention my company&quot;.</CharHint>}
        >
          <Textarea id="exp-instructions" rows={2} placeholder="e.g. Keep it humble. Mention that slides are in the comments." {...register("experience.instructions")} />
        </Field>
      </FormSection>

      <FormSection id="preferences" step="D" title="Writing preferences" description="Sets the voice for all three variations.">
        <Field label="Post format" hint={POST_FORMAT_HINTS[format]}>
          <Controller
            control={control}
            name="preferences.format"
            render={({ field }) => (
              <ChoiceGroup
                label="Post format"
                value={field.value ?? "auto"}
                onChange={field.onChange}
                options={POST_FORMATS.map((v) => ({ value: v, label: POST_FORMAT_LABELS[v], description: POST_FORMAT_HINTS[v] }))}
              />
            )}
          />
        </Field>
        <Field label="Writing style">
          <Controller
            control={control}
            name="preferences.style"
            render={({ field }) => (
              <ChoiceGroup
                label="Writing style"
                value={field.value}
                onChange={field.onChange}
                options={WRITING_STYLES.map((v) => ({ value: v, label: WRITING_STYLE_LABELS[v] }))}
              />
            )}
          />
        </Field>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Post length">
            <Controller
              control={control}
              name="preferences.length"
              render={({ field }) => (
                <ChoiceGroup
                  label="Post length"
                  value={field.value}
                  onChange={field.onChange}
                  options={POST_LENGTHS.map((v) => ({ value: v, label: POST_LENGTH_LABELS[v] }))}
                />
              )}
            />
          </Field>
          <Field label="Language" htmlFor="pref-language">
            <Controller
              control={control}
              name="preferences.language"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="pref-language" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map((lang) => (
                      <SelectItem key={lang} value={lang}>
                        {LANGUAGE_LABELS[lang]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        </div>
        <Field label="Tone">
          <Controller
            control={control}
            name="preferences.tone"
            render={({ field }) => (
              <ChoiceGroup label="Tone" value={field.value} onChange={field.onChange} options={TONES.map((v) => ({ value: v, label: TONE_LABELS[v] }))} />
            )}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            control={control}
            name="preferences.hashtags"
            render={({ field }) => (
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-3.5 py-3">
                <span>
                  <span className="block text-[13px] font-medium">Hashtags</span>
                  <span className="block text-xs text-muted-foreground">Suggest 3 to 5 relevant tags</span>
                </span>
                <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Include hashtags" />
              </label>
            )}
          />
          <Controller
            control={control}
            name="preferences.emojis"
            render={({ field }) => (
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-3.5 py-3">
                <span>
                  <span className="block text-[13px] font-medium">Emojis</span>
                  <span className="block text-xs text-muted-foreground">A few, only where they add meaning</span>
                </span>
                <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Allow emojis" />
              </label>
            )}
          />
        </div>
        <Field label="Call to action" htmlFor="pref-cta" optional error={errors.preferences?.cta?.message} hint="How you'd like the post to end, if at all.">
          <Input id="pref-cta" placeholder="e.g. Join us at the next meetup on 12 December" {...register("preferences.cta")} />
        </Field>
      </FormSection>

      <FormSection
        id="photos"
        step="E"
        title="Event photos"
        description="Shown in the preview and posted with your post on LinkedIn (JPEG, PNG or GIF)."
      >
        <ImageUploader value={images} onChange={onImagesChange} />
      </FormSection>
    </div>
  );
}
