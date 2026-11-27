"use client";

import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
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
    formState: { errors, submitCount },
  } = form;
  const hints = template?.hints;
  const format = useWatch({ control, name: "preferences.format" }) ?? "auto";
  const [description, whatHappened] = watch(["event.description", "experience.whatHappened"]);
  // Each failed submit re-opens the sections that have errors.
  const errorIn = (section: keyof PostFormValues) => (errors[section] ? submitCount : 0);

  return (
    <div className="flex flex-col gap-5">
      <FormSection
        id="event"
        step="A"
        title="Event information"
        description="Where you were and what happened. The more specific you are, the more it will sound like you."
        revealOnError={errorIn("event") || errorIn("experience")}
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Event name" htmlFor="event-name" required error={errors.event?.name?.message}>
            <Input
              id="event-name"
              placeholder={hints?.eventName ?? "e.g. AI Summit"}
              aria-invalid={errors.event?.name ? true : undefined}
              {...register("event.name")}
            />
          </Field>
          <Field label="Event type" htmlFor="event-type" required error={errors.event?.type?.message}>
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
          <Field label="Location" htmlFor="event-location" error={errors.event?.location?.message}>
            <Input id="event-location" placeholder="e.g. Pune, India" {...register("event.location")} />
          </Field>
          <Field label="Date" htmlFor="event-date" error={errors.event?.date?.message}>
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
        <Field
          label="What happened?"
          htmlFor="exp-what"
          required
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
        <Field label="Event highlights" htmlFor="exp-highlights" hint="Short, concrete highlights. Press Enter to add each one.">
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
      </FormSection>

      <FormSection
        id="people"
        step="B"
        title="People & mentions"
        description="Names are written as plain text in your post."
        revealOnError={errorIn("people")}
        info={
          <>
            Names won&apos;t become clickable @mentions: LinkedIn only lets apps create those with verified member IDs. To tag people, use
            <span className="font-medium text-foreground"> Tag in LinkedIn</span> after writing, or edit the post on LinkedIn after publishing.
          </>
        }
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Special thanks to" htmlFor="people-thanks" hint="People you want to thank. Press Enter after each name.">
            <Controller
              control={control}
              name="people.thanks"
              render={({ field }) => (
                <TagInput id="people-thanks" value={field.value} onChange={field.onChange} placeholder="e.g. John, Jane" ariaDescribedBy="people-thanks-hint" />
              )}
            />
          </Field>
          <Field label="People to mention" htmlFor="people-mentions" hint="People you met or want to reference.">
            <Controller
              control={control}
              name="people.mentions"
              render={({ field }) => (
                <TagInput id="people-mentions" value={field.value} onChange={field.onChange} placeholder="e.g. Alex, Sofia" ariaDescribedBy="people-mentions-hint" />
              )}
            />
          </Field>
          <Field label="Organizations" htmlFor="people-orgs" hint="Organisers, sponsors or communities." className="sm:col-span-2">
            <Controller
              control={control}
              name="people.organizations"
              render={({ field }) => (
                <TagInput id="people-orgs" value={field.value} onChange={field.onChange} max={15} placeholder="e.g. KCD Pune" ariaDescribedBy="people-orgs-hint" />
              )}
            />
          </Field>
        </div>
        <Field
          label="Add URL"
          htmlFor="people-urls"
          hint="LinkedIn profile URLs of people to tag later. Not sent to the AI."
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
                addLabel="Add URL"
                maxLength={300}
                itemErrors={Array.isArray(errors.people?.profileUrls) ? errors.people.profileUrls.map((e) => e?.message) : undefined}
              />
            )}
          />
        </Field>
      </FormSection>

      <FormSection id="preferences" step="C" title="Writing preferences" description="Sets the voice for all three variations." revealOnError={errorIn("preferences")}>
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
        <Field
          label="How should it be written?"
          htmlFor="pref-direction"
          error={errors.preferences?.direction?.message}
          hint="The points to make, in what order, and how to end. Optional: leave it empty and the AI decides."
        >
          <Textarea
            id="pref-direction"
            rows={4}
            maxLength={600}
            className="min-h-24 resize-y"
            placeholder={"e.g. Open with the bug we almost missed.\nThen 3 short points on what I learned.\nEnd by inviting people to the next meetup on 12 December."}
            {...register("preferences.direction")}
          />
        </Field>
      </FormSection>

      <FormSection
        id="photos"
        step="D"
        title="Event photos"
        description="Shown in the preview and posted with your post on LinkedIn (JPEG, PNG or GIF)."
      >
        <ImageUploader value={images} onChange={onImagesChange} />
      </FormSection>
    </div>
  );
}
