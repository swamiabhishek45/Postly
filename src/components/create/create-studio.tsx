"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, type FieldErrors } from "react-hook-form";
import { useUser } from "@clerk/nextjs";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { ArrowLeft, AtSign, CalendarClock, Check, CircleAlert, GalleryHorizontalEnd, ImagePlus, Loader2, RefreshCw, Save, Send, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageUploader } from "@/components/forms/image-uploader";
import { MAX_IMAGES } from "@/lib/validations/draft";
import { useApp } from "@/components/providers/app-provider";
import { PostForm } from "@/components/forms/post-form";
import { VariationTabs } from "@/components/editor/variation-tabs";
import { PostEditor } from "@/components/editor/post-editor";
import { PostPreview } from "@/components/preview/post-preview";
import { PublishDialog } from "@/components/linkedin/publish-dialog";
import { OpenInLinkedInDialog } from "@/components/linkedin/open-in-linkedin-dialog";
import { ScheduleDialog } from "@/components/schedule/schedule-dialog";
import { TemplateIcon } from "@/components/templates/template-icon";
import { useVariations } from "@/hooks/use-variations";
import { useOAuthResult } from "@/hooks/use-oauth-result";
import { useBilling } from "@/components/billing/billing-provider";
import { allowanceLabel } from "@/lib/billing/plans";
import { apiFetch, errorMessage } from "@/lib/api/client";
import { REFINE_ACTIONS, type RefineAction } from "@/lib/ai/prompts";
import { draftTitle } from "@/lib/data/defaults";
import { getTemplate, TEMPLATES, type PostTemplate } from "@/lib/templates";
import { emptyPostForm, postFormSchema, type PostFormValues, type WritingStyle } from "@/lib/validations/post-form";
import type { DraftInput, DraftStatus, EventImage, GenerationResult, PostVariation, VariationKey } from "@/types";

type View = "details" | "write";

function preferredVariation(style: WritingStyle): VariationKey {
  if (style === "storytelling") return "storytelling";
  if (style === "casual" || style === "friendly" || style === "excited") return "casual";
  return "professional";
}

/** Dot-path of the first field with an error, in form order. */
function firstErrorPath(errors: FieldErrors, prefix = ""): string | null {
  for (const [key, value] of Object.entries(errors)) {
    if (!value) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof (value as { message?: unknown }).message === "string" && (value as { ref?: unknown }).ref) return path;
    if (typeof value === "object") {
      const nested = firstErrorPath(value as FieldErrors, path);
      if (nested) return nested;
    }
  }
  return null;
}

export function CreateStudio() {
  const { store, settings, settingsLoaded, config, linkedin } = useApp();
  const billing = useBilling();
  const { user: clerkUser } = useUser();
  const router = useRouter();
  const params = useSearchParams();
  const draftParam = params.get("draft");
  const templateParam = params.get("template");
  const oauthResult = useOAuthResult();

  const form = useForm<PostFormValues>({
    resolver: zodResolver(postFormSchema),
    defaultValues: emptyPostForm(),
    mode: "onTouched",
  });
  const variations = useVariations();

  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<View>("details");
  const [template, setTemplate] = useState<PostTemplate | undefined>(undefined);
  const [images, setImages] = useState<EventImage[]>([]);
  const [photosOpen, setPhotosOpen] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<DraftStatus>("draft");
  const [centralMessage, setCentralMessage] = useState("");
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [refining, setRefining] = useState<RefineAction | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [openInLinkedIn, setOpenInLinkedIn] = useState(false);
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const loadedKey = useRef<string | null>(null);
  const suppressDirty = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const openPublishAfterLoad = useRef(false);
  /** The draft id as soon as a save returns it, for saves already queued behind that one. */
  const draftIdRef = useRef<string | null>(null);
  /** Counts edits; a save only clears `dirty` if nothing changed while it ran. */
  const editSeq = useRef(0);
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  /** Bumped whenever another draft (or a new post) is loaded into the page. */
  const loadSeq = useRef(0);

  const markDirty = useCallback(() => {
    editSeq.current += 1;
    setDirty(true);
  }, []);

  const resetForm = useCallback(
    (values: PostFormValues) => {
      suppressDirty.current = true;
      form.reset(values);
      setTimeout(() => {
        suppressDirty.current = false;
      }, 0);
    },
    [form],
  );

  // Any form edit marks the workspace as unsaved.
  useEffect(() => {
    const subscription = form.watch(() => {
      if (!suppressDirty.current) markDirty();
    });
    return () => subscription.unsubscribe();
  }, [form, markDirty]);

  // Load a draft or initialise a new post (once settings are known, so defaults apply).
  useEffect(() => {
    if (!settingsLoaded) return;
    const key = `${draftParam}|${templateParam}`;
    if (loadedKey.current === key) return;
    loadedKey.current = key;
    loadSeq.current += 1;
    setSaving(false);
    abortRef.current?.abort();

    if (draftParam) {
      setLoadState("loading");
      store
        .getDraft(draftParam)
        .then((draft) => {
          resetForm(draft.formData);
          setTemplate(getTemplate(draft.formData.templateSlug));
          setImages(draft.images);
          setDraftId(draft.id);
          draftIdRef.current = draft.id;
          setDraftStatus(draft.status);
          setScheduledAt(draft.scheduledAt);
          setScheduleError(draft.scheduleError);
          setCentralMessage(draft.centralMessage);
          setGeneratedAt(draft.generatedAt);
          variations.load(draft.generatedVariations, draft.selectedVariation ?? "professional");
          setView(draft.generatedVariations.length ? "write" : "details");
          setGenerateError(null);
          setDirty(false);
          setLoadState("ready");
          if (params.get("publish") === "1") openPublishAfterLoad.current = true;
        })
        .catch((error) => {
          setLoadError(errorMessage(error));
          setLoadState("error");
        });
      return;
    }

    const { avoidPhrases: _avoid, weeklyGoal: _goal, voiceSamples: _voice, ...defaults } = settings.defaults;
    const values = emptyPostForm(defaults);
    const chosen = getTemplate(templateParam);
    if (chosen) {
      values.event.type = chosen.eventType;
      values.preferences = { ...values.preferences, ...chosen.preferences };
      values.templateSlug = chosen.slug;
    }
    resetForm(values);
    setTemplate(chosen);
    setImages([]);
    setDraftId(null);
    draftIdRef.current = null;
    setDraftStatus("draft");
    setScheduledAt(null);
    setScheduleError(null);
    setCentralMessage("");
    setGeneratedAt(null);
    variations.load([], "professional");
    setView("details");
    setGenerateError(null);
    setDirty(false);
    setLoadState("ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsLoaded, draftParam, templateParam]);

  // Returning from LinkedIn OAuth with ?publish=1 reopens the publish dialog.
  useEffect(() => {
    if (loadState === "ready" && openPublishAfterLoad.current && oauthResult === "connected") {
      openPublishAfterLoad.current = false;
      setPublishOpen(true);
    }
  }, [loadState, oauthResult]);

  // Warn before leaving with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  useEffect(() => () => abortRef.current?.abort(), []);

  type SaveOptions = { silent?: boolean; variations?: PostVariation[]; selected?: VariationKey; centralMessage?: string; generatedAt?: string | null };

  /** The draft as it stands right now, so a queued save writes what was there when it was asked for. */
  const buildPayload = (options: SaveOptions): DraftInput => {
    const values = form.getValues();
    const list = options.variations ?? variations.variations;
    const selected = options.selected ?? variations.selected;
    return {
      title: draftTitle(values.event.name),
      eventName: values.event.name.trim(),
      formData: values,
      generatedVariations: list,
      centralMessage: options.centralMessage ?? centralMessage,
      selectedVariation: list.length ? selected : null,
      finalContent: list.find((v) => v.key === selected)?.content ?? "",
      images,
      generatedAt: options.generatedAt !== undefined ? options.generatedAt : generatedAt,
    };
  };
  const buildPayloadRef = useRef(buildPayload);
  useEffect(() => {
    buildPayloadRef.current = buildPayload;
  });

  /**
   * Saves the draft. Saves run one at a time, so a new post is created once, never twice.
   * A save asked for before switching to another draft still lands on the draft it was asked for.
   */
  const save = useCallback(
    (options: SaveOptions = {}): Promise<string> => {
      const payload = buildPayloadRef.current(options);
      const session = loadSeq.current;
      const askedFor = draftIdRef.current;
      const seq = editSeq.current;
      const run = async () => {
        const current = loadSeq.current === session;
        const existing = current ? draftIdRef.current : askedFor;
        if (current) setSaving(true);
        try {
          const saved = existing ? await store.updateDraft(existing, payload) : await store.createDraft(payload);
          if (loadSeq.current !== session) return saved.id;
          if (!existing) {
            draftIdRef.current = saved.id;
            setDraftId(saved.id);
            loadedKey.current = `${saved.id}|null`;
            router.replace(`/create?draft=${saved.id}`, { scroll: false });
          }
          setDraftStatus(saved.status);
          setScheduledAt(saved.scheduledAt);
          setScheduleError(saved.scheduleError);
          if (editSeq.current === seq) setDirty(false);
          if (!options.silent) toast.success("Draft saved");
          return saved.id;
        } catch (error) {
          toast.error(errorMessage(error, "Couldn't save your draft."), { id: "draft-save" });
          throw error;
        } finally {
          if (loadSeq.current === session) setSaving(false);
        }
      };
      const next = saveChain.current.then(run, run);
      saveChain.current = next.catch(() => undefined);
      return next;
    },
    [store, router],
  );

  const onInvalid = (errors: FieldErrors<PostFormValues>) => {
    setView("details");
    const path = firstErrorPath(errors);
    if (path) setTimeout(() => form.setFocus(path as Parameters<typeof form.setFocus>[0]), 50);
  };

  const generate = form.handleSubmit(async (values) => {
    // Out of free posts and credits: offer credits instead of a request the server would refuse.
    if (!billing.ensure("post")) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setGenerating(true);
    setGenerateError(null);
    setView("write");
    try {
      const result = await apiFetch<GenerationResult>("/api/generate", {
        method: "POST",
        json: { form: values, avoidPhrases: settings.defaults.avoidPhrases, voiceSamples: settings.defaults.voiceSamples },
        signal: controller.signal,
      });
      const preferred = preferredVariation(values.preferences.style);
      variations.load(result.variations, preferred);
      setCentralMessage(result.centralMessage);
      setGeneratedAt(result.generatedAt);
      toast.success("Three variations ready");
      // Never lose AI output: save it straight away.
      await save({
        silent: true,
        variations: result.variations,
        selected: preferred,
        centralMessage: result.centralMessage,
        generatedAt: result.generatedAt,
      }).catch(() => setDirty(true));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (billing.handlePaymentError(error, "post")) {
        if (!variations.variations.length) setView("details");
        return;
      }
      setGenerateError(errorMessage(error));
    } finally {
      // The server charged (or refunded) this run; show the new balance.
      void billing.refresh();
      if (abortRef.current === controller) {
        abortRef.current = null;
        setGenerating(false);
      }
    }
  }, onInvalid);

  const cancelGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setGenerating(false);
    if (!variations.variations.length) setView("details");
  };

  const requestGenerate = () => {
    if (!billing.ensure("post")) return;
    if (variations.variations.some((v) => v.content !== v.original)) setConfirmRegenerate(true);
    else void generate();
  };

  const refine = async (action: RefineAction) => {
    const current = variations.current;
    if (!current) return;
    const key = current.key;
    const prefs = form.getValues("preferences");
    setRefining(action);
    try {
      const { content } = await apiFetch<{ content: string }>("/api/refine", {
        method: "POST",
        json: {
          action,
          content: current.content,
          emojis: prefs.emojis,
          hashtags: prefs.hashtags,
          avoidPhrases: settings.defaults.avoidPhrases,
        },
      });
      variations.apply(key, content);
      markDirty();
      toast.success(REFINE_ACTIONS[action].label, {
        action: {
          label: "Undo",
          onClick: () => {
            variations.undo(key);
            markDirty();
          },
        },
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRefining(null);
    }
  };

  const applyTemplate = (next: PostTemplate) => {
    form.setValue("event.type", next.eventType, { shouldDirty: true });
    for (const [field, value] of Object.entries(next.preferences)) {
      form.setValue(`preferences.${field as keyof PostFormValues["preferences"]}`, value as never, { shouldDirty: true });
    }
    form.setValue("templateSlug", next.slug, { shouldDirty: true });
    setTemplate(next);
    toast.success(`${next.name} template applied`, { description: "Event type, preferences and guidance were updated." });
  };

  // Drafts open from the device cache, so this is at most a frame; nothing to show for it.
  if (loadState === "loading") return <div className="min-h-dvh" aria-busy="true" />;

  if (loadState === "error") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
        <CircleAlert className="size-8 text-muted-foreground" />
        <h1 className="text-lg font-semibold">Couldn&apos;t open this draft</h1>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/drafts")}>
            Back to drafts
          </Button>
          <Button onClick={() => router.push("/create")}>Start a new post</Button>
        </div>
      </div>
    );
  }

  const eventName = form.watch("event.name");
  const current = variations.current;
  const hasVariations = variations.variations.length > 0;
  const previewName = settings.displayName || linkedin?.profile?.name || clerkUser?.fullName || config.user?.name || "";
  const previewAvatar = settings.avatarUrl || linkedin?.profile?.picture || (clerkUser?.hasImage ? clerkUser.imageUrl : null);

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col lg:min-h-dvh">
      {/* Header */}
      <div className="sticky top-14 z-20 border-b bg-background/90 backdrop-blur lg:top-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6 lg:px-10">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            <h1 className="truncate text-base font-semibold">{eventName.trim() || "New post"}</h1>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
              {draftStatus === "scheduled" && scheduledAt ? (
                <span className="flex items-center gap-1 font-medium text-brand">
                  <CalendarClock className="size-3" /> Scheduled · {format(new Date(scheduledAt), "EEE d MMM, HH:mm")}
                </span>
              ) : saving ? (
                <>
                  <Loader2 className="size-3 animate-spin" /> Saving…
                </>
              ) : dirty ? (
                "Unsaved changes"
              ) : draftId ? (
                <>
                  <Check className="size-3" /> {draftStatus === "published" ? "Published · saved" : "Saved"}
                  {config.storage === "local" ? " in this browser" : ""}
                </>
              ) : (
                "Not saved yet"
              )}
            </p>
          </div>

          <div role="tablist" aria-label="Workspace view" className="flex rounded-lg border bg-muted/50 p-0.5">
            {(["details", "write"] as const).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                disabled={key === "write" && !hasVariations && !generating && !generateError}
                onClick={() => setView(key)}
                className={cn(
                  "h-7 rounded-md px-3 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  view === key ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {key === "details" ? "1. Details" : "2. Write"}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <ActionButton
              variant="outline"
              icon={Save}
              onAction={() => save({ silent: true })}
              busy={saving}
              busyLabel={<span className="hidden sm:inline">Saving…</span>}
              doneLabel={<span className="hidden sm:inline">Saved</span>}
              disabled={generating}
              aria-label="Save draft"
            >
              <span className="hidden sm:inline">Save draft</span>
            </ActionButton>
            {view === "write" && hasVariations && draftStatus !== "published" && draftStatus !== "publishing" ? (
              <Button
                variant="outline"
                onClick={() => setScheduleOpen(true)}
                disabled={generating || !current?.content.trim()}
                aria-label={draftStatus === "scheduled" ? "Change schedule" : "Schedule"}
              >
                <CalendarClock />
                <span className="hidden sm:inline">{draftStatus === "scheduled" ? "Change schedule" : "Schedule"}</span>
              </Button>
            ) : null}
            {view === "write" && hasVariations ? (
              <Button
                variant="outline"
                onClick={() => setOpenInLinkedIn(true)}
                disabled={generating || !current?.content.trim()}
                aria-label="Tag people in LinkedIn"
                title="Open in LinkedIn to tag people with @"
              >
                <AtSign />
                <span className="hidden sm:inline">Tag in LinkedIn</span>
              </Button>
            ) : null}
            {view === "write" && hasVariations ? (
              <Button onClick={() => setPublishOpen(true)} disabled={generating || !current?.content.trim()}>
                <Send />
                Publish
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {view === "details" ? (
        <div className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-16 sm:px-6 lg:px-10">
          <div className="mx-auto w-full max-w-3xl">
            <h1 className="sr-only">New post</h1>
            {!draftId ? (
              <div className="mb-5">
                <p className="mb-2 text-xs font-medium text-muted-foreground">Start from a template</p>
                <div className="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.slug}
                      type="button"
                      onClick={() => applyTemplate(t)}
                      aria-pressed={template?.slug === t.slug}
                      className={cn(
                        "flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors",
                        template?.slug === t.slug
                          ? "border-brand/40 bg-brand-soft text-foreground"
                          : "bg-background text-foreground/75 hover:border-foreground/25 hover:text-foreground",
                      )}
                    >
                      <TemplateIcon icon={t.icon} className="size-3.5" />
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {!config.ai.configured ? (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/5 px-4 py-3 text-sm">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
                <p>
                  AI generation isn&apos;t configured. Add <code className="font-mono text-xs">OPENAI_API_KEY</code> to{" "}
                  <code className="font-mono text-xs">.env.local</code> and restart the server. You can still fill in and save drafts.
                </p>
              </div>
            ) : null}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                requestGenerate();
              }}
              noValidate
            >
              <PostForm
                form={form}
                images={images}
                onImagesChange={(next) => {
                  setImages(next);
                  markDirty();
                }}
                template={template}
              />
            </form>

            {/* After the last section (photos), where the form naturally ends. */}
            <div className="mt-8 flex flex-col items-center gap-2.5">
              <div className="flex w-full items-center gap-2">
                {hasVariations ? (
                  <Button variant="outline" size="lg" className="h-12" onClick={() => setView("write")}>
                    Back to editor
                  </Button>
                ) : null}
                <ActionButton
                  onClick={requestGenerate}
                  busy={generating}
                  busyLabel="Generating…"
                  disabled={!generating && !config.ai.configured}
                  size="lg"
                  className="h-12 flex-1 px-6 text-[15px]"
                >
                  {hasVariations ? "Regenerate posts" : "Generate posts"}
                </ActionButton>
              </div>
              {billing.status ? (
                <button type="button" onClick={() => billing.openPaywall()} className="text-xs text-muted-foreground tabular-nums underline-offset-4 hover:text-foreground hover:underline">
                  {allowanceLabel(billing.status, "post")}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
            <div className="flex min-w-0 flex-col gap-4">
              {generating ? (
                <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
                  <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Loader2 className="size-4 animate-spin text-brand" />
                      <div>
                        <p className="text-sm font-medium">Writing three variations…</p>
                        <p className="text-xs text-muted-foreground">This usually takes 10 to 30 seconds.</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={cancelGeneration}>
                      <X /> Cancel
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[0, 1, 2].map((i) => (
                      <Skeleton key={i} className="h-14 rounded-lg" />
                    ))}
                  </div>
                  <Skeleton className="h-[380px] rounded-xl" />
                </div>
              ) : generateError && !hasVariations ? (
                <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-14 text-center">
                  <CircleAlert className="size-7 text-destructive" />
                  <div>
                    <p className="font-medium">Generation failed</p>
                    <p className="mt-1 max-w-md text-sm text-muted-foreground">{generateError}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setView("details")}>
                      <ArrowLeft /> Edit details
                    </Button>
                    <Button onClick={() => void generate()}>
                      <RefreshCw /> Try again
                    </Button>
                  </div>
                </div>
              ) : current ? (
                <>
                  {scheduleError && draftStatus === "draft" ? (
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      <span className="min-w-0 break-words">
                        <span className="font-medium">Scheduled publish failed{scheduledAt ? ` (${format(new Date(scheduledAt), "d MMM, HH:mm")})` : ""}:</span>{" "}
                        {scheduleError}
                      </span>
                      <Button variant="outline" size="sm" onClick={() => setScheduleOpen(true)}>
                        <CalendarClock /> Reschedule
                      </Button>
                    </div>
                  ) : null}
                  {generateError ? (
                    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      <span className="min-w-0 break-words">{generateError}</span>
                      <Button variant="ghost" size="icon-xs" onClick={() => setGenerateError(null)} aria-label="Dismiss">
                        <X />
                      </Button>
                    </div>
                  ) : null}

                  <VariationTabs
                    variations={variations.variations}
                    selected={variations.selected}
                    onSelect={(key) => {
                      variations.select(key);
                      markDirty();
                    }}
                  />

                  <PostEditor
                    variation={current}
                    content={current.content}
                    onType={(content) => {
                      variations.type(current.key, content);
                      markDirty();
                    }}
                    onApply={(content) => {
                      variations.apply(current.key, content);
                      markDirty();
                    }}
                    canUndo={variations.canUndo}
                    canRedo={variations.canRedo}
                    onUndo={() => {
                      variations.undo(current.key);
                      markDirty();
                    }}
                    onRedo={() => {
                      variations.redo(current.key);
                      markDirty();
                    }}
                    busy={refining !== null}
                    avoidPhrases={settings.defaults.avoidPhrases}
                    refining={refining}
                    onRefine={refine}
                    refineDisabled={!config.ai.configured || current.content.trim().length < 20}
                  />

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Button
                      variant="outline"
                      className="w-full"
                      disabled={saving || !current.content.trim()}
                      onClick={async () => {
                        try {
                          const id = dirty || !draftId ? await save({ silent: true }) : draftId;
                          router.push(`/carousel?draft=${id}`);
                        } catch {
                          // save() already showed the error.
                        }
                      }}
                    >
                      <GalleryHorizontalEnd /> Make a carousel
                    </Button>
                    <Button variant="outline" className="w-full" onClick={requestGenerate} disabled={!config.ai.configured || refining !== null}>
                      <RefreshCw /> Regenerate all
                    </Button>
                    <Button variant="outline" className="w-full" onClick={() => setPhotosOpen(true)}>
                      <ImagePlus /> {images.length ? `Photos · ${images.length}` : "Add photos"}
                    </Button>
                  </div>
                </>
              ) : null}
            </div>

            <aside aria-label="Preview" className="min-w-0">
              <div className="sticky top-24 flex flex-col gap-3">
                <PostPreview
                  content={current?.content ?? ""}
                  name={previewName}
                  headline={settings.headline}
                  avatarUrl={previewAvatar}
                  images={images}
                />
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* The same photos as the Details step: they show in the preview and post with it. */}
      <Dialog open={photosOpen} onOpenChange={setPhotosOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Photos</DialogTitle>
            <DialogDescription>Shown in the preview and posted with your post on LinkedIn. Up to {MAX_IMAGES}.</DialogDescription>
          </DialogHeader>
          <ImageUploader
            value={images}
            onChange={(next) => {
              setImages(next);
              markDirty();
            }}
          />
          <DialogFooter>
            <Button onClick={() => setPhotosOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmRegenerate} onOpenChange={setConfirmRegenerate}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace your edited variations?</AlertDialogTitle>
            <AlertDialogDescription>
              Regenerating writes three new variations and discards your edits to the current ones. Copy anything you want to keep first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmRegenerate(false);
                void generate();
              }}
            >
              Regenerate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ScheduleDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        scheduledAt={draftStatus === "scheduled" ? scheduledAt : null}
        prepare={async () => {
          const id = dirty || !draftId ? await save({ silent: true }) : draftId;
          return { draftId: id, content: current?.content ?? "" };
        }}
        returnTo={draftId ? `/create?draft=${draftId}` : "/create"}
        onChange={(draft) => {
          setDraftStatus(draft.status);
          setScheduledAt(draft.scheduledAt);
          setScheduleError(draft.scheduleError);
        }}
      />

      <OpenInLinkedInDialog
        open={openInLinkedIn}
        onOpenChange={setOpenInLinkedIn}
        content={current?.content ?? ""}
        images={images}
        people={{
          thanks: form.getValues("people.thanks") ?? [],
          mentions: form.getValues("people.mentions") ?? [],
          organizations: form.getValues("people.organizations") ?? [],
          profileUrls: form.getValues("people.profileUrls") ?? [],
        }}
      />

      <PublishDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        content={current?.content ?? ""}
        images={images}
        ensureSaved={async () => (dirty || !draftId ? await save({ silent: true }) : draftId)}
        onPublished={(post) => {
          if (post.status === "published") setDraftStatus("published");
        }}
      />
    </div>
  );
}
