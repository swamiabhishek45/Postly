"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Copy,
  Download,
  GalleryHorizontalEnd,
  Plus,
  Scissors,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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
import { useApp, useDrafts } from "@/components/providers/app-provider";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ChoiceGroup } from "@/components/forms/choice-group";
import { useOAuthResult } from "@/hooks/use-oauth-result";
import { useBilling } from "@/components/billing/billing-provider";
import { allowanceLabel } from "@/lib/billing/plans";
import { apiFetch, errorMessage } from "@/lib/api/client";
import { downloadBytes, pdfFilename, renderCarouselPdf } from "@/lib/carousel/export";
import { slidesFromPost } from "@/lib/carousel/split";
import { THEMES } from "@/lib/carousel/themes";
import {
  blankSlide,
  MAX_SLIDES,
  newSlideId,
  SLIDE_LAYOUT_HINTS,
  SLIDE_LAYOUT_LABELS,
  SLIDE_LAYOUTS,
  THEME_KEYS,
  type Carousel,
  type CarouselDesign,
  type CarouselSlide,
} from "@/lib/carousel/types";
import { formatRelative, snippet } from "@/lib/format";
import type { Draft } from "@/types";
import { CarouselPublishDialog } from "./carousel-publish-dialog";
import { ScaledSlide, Slide } from "./slide";

const AVATAR_PROXY_HOSTS = ["media.licdn.com", "img.clerk.com", "images.clerk.dev"];

/** Profile photos on other origins are served through /api/avatar so they can be drawn into the PDF. */
function exportableAvatar(src: string | null | undefined): string | null {
  if (!src) return null;
  if (src.startsWith("data:")) return src;
  try {
    const url = new URL(src);
    if (AVATAR_PROXY_HOSTS.includes(url.hostname)) return `/api/avatar?url=${encodeURIComponent(src)}`;
  } catch {
    return null;
  }
  return src;
}

export function CarouselStudio() {
  const params = useSearchParams();
  const draftId = params.get("draft");
  useOAuthResult();
  return draftId ? <CarouselEditor key={draftId} draftId={draftId} /> : <DraftPicker />;
}

function DraftPicker() {
  const { drafts, ready: loaded } = useDrafts();
  const ready = drafts.filter((d) => d.finalContent.trim().length >= 40);

  return (
    <PageContainer>
      <PageHeader
        title="Carousels"
        description="Turn a post into swipeable slides. LinkedIn shows them as a document post, and people can flip through each idea."
      />
      {!loaded ? null : ready.length === 0 ? (
        <EmptyState
          icon={GalleryHorizontalEnd}
          title="No posts to turn into slides yet"
          description="Write or generate a post first. Then come back here, or use “Make a carousel” in the editor."
          action={
            <Button size="sm" asChild>
              <Link href="/create">Write a post</Link>
            </Button>
          }
        />
      ) : (
        <>
          <p className="mb-3 text-sm font-medium">Pick a post</p>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ready.map((draft) => (
              <li key={draft.id}>
                <Link
                  href={`/carousel?draft=${draft.id}`}
                  className="flex h-full flex-col gap-2 rounded-xl border bg-card p-4 transition-[border-color,box-shadow] hover:border-foreground/20 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                >
                  <span className="truncate text-sm font-medium">{draft.title}</span>
                  <span className="line-clamp-3 text-[13px] leading-5 break-words text-muted-foreground">{snippet(draft.finalContent, 200)}</span>
                  <span className="mt-auto text-xs text-muted-foreground">Edited {formatRelative(draft.updatedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </PageContainer>
  );
}

/**
 * Width of the element, kept in sync as the layout changes. A callback ref, so it
 * starts measuring whenever the element mounts, even after a loading state.
 */
function useWidth<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!element) return;
    // ResizeObserver reports the current size as soon as it starts observing.
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [setElement, width] as const;
}

type Panel = "slide" | "design";

function CarouselEditor({ draftId }: { draftId: string }) {
  const { store, settings, linkedin, config } = useApp();
  const billing = useBilling();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [carousel, setCarousel] = useState<Carousel | null>(null);
  const [selected, setSelected] = useState(0);
  const [panel, setPanel] = useState<Panel>("slide");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [writing, setWriting] = useState(false);
  const [slideCount, setSlideCount] = useState<string>("auto");
  const [exporting, setExporting] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState<null | "ai" | "split">(null);
  const exportRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [previewRef, previewWidth] = useWidth<HTMLDivElement>();

  useEffect(() => {
    let active = true;
    store.getDraft(draftId).then(
      (loaded) => {
        if (!active) return;
        setDraft(loaded);
        setCarousel(loaded.carousel);
      },
      (error) => active && setLoadError(errorMessage(error)),
    );
    return () => {
      active = false;
    };
  }, [store, draftId]);

  const defaultDesign = useCallback(
    (): CarouselDesign => ({
      theme: "studio",
      showSignature: true,
      showNumbers: true,
      name: settings.displayName || linkedin?.profile?.name || config.user?.name || "",
      handle: settings.headline.slice(0, 80),
    }),
    [settings.displayName, settings.headline, linkedin?.profile?.name, config.user?.name],
  );

  const update = useCallback((next: (current: Carousel) => Carousel) => {
    setCarousel((current) => (current ? next(current) : current));
    setDirty(true);
  }, []);

  const save = useCallback(
    async (value: Carousel | null) => {
      setSaving(true);
      try {
        await store.updateDraft(draftId, { carousel: value });
        setDirty(false);
      } catch (error) {
        toast.error(errorMessage(error, "Couldn't save your slides."));
      } finally {
        setSaving(false);
      }
    },
    [store, draftId],
  );

  // Autosave a moment after the last change.
  useEffect(() => {
    if (!dirty || !carousel) return;
    const timer = setTimeout(() => void save(carousel), 1200);
    return () => clearTimeout(timer);
  }, [dirty, carousel, save]);

  const start = async (mode: "ai" | "split") => {
    if (!draft) return;
    const post = draft.finalContent;
    let slides: CarouselSlide[];
    if (mode === "ai") {
      // Out of free carousels and credits: offer credits instead of a request the server would refuse.
      if (!billing.ensure("carousel")) return;
      setWriting(true);
      try {
        const result = await apiFetch<{ slides: CarouselSlide[] }>("/api/carousel", {
          method: "POST",
          json: {
            post,
            topic: draft.eventName,
            slideCount: slideCount === "auto" ? null : Number(slideCount),
            avoidPhrases: settings.defaults.avoidPhrases,
          },
        });
        slides = result.slides;
      } catch (error) {
        if (!billing.handlePaymentError(error, "carousel")) toast.error(errorMessage(error, "Couldn't write the slides."));
        return;
      } finally {
        setWriting(false);
        void billing.refresh();
      }
    } else {
      slides = slidesFromPost(post, { eyebrow: draft.eventName });
    }
    const next: Carousel = { slides, design: carousel?.design ?? defaultDesign() };
    setCarousel(next);
    setSelected(0);
    setPanel("slide");
    setDirty(true);
  };

  const exportPdf = async (): Promise<Uint8Array | null> => {
    if (!carousel || !draft) return null;
    const nodes = exportRefs.current.slice(0, carousel.slides.length).filter((n): n is HTMLDivElement => Boolean(n));
    return renderCarouselPdf(nodes, draft.title);
  };

  const download = async () => {
    setExporting(true);
    try {
      const bytes = await exportPdf();
      if (bytes) downloadBytes(bytes, pdfFilename(draft?.title ?? "carousel"));
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't create the PDF."));
    } finally {
      setExporting(false);
    }
  };

  const avatarSrc = useMemo(
    () => exportableAvatar(settings.avatarUrl || linkedin?.profile?.picture),
    [settings.avatarUrl, linkedin?.profile?.picture],
  );

  if (loadError) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
        <CircleAlert className="size-8 text-muted-foreground" />
        <h1 className="text-lg font-semibold">Couldn&apos;t open this post</h1>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <Button variant="outline" onClick={() => router.push("/carousel")}>
          Pick another post
        </Button>
      </div>
    );
  }
  if (!draft) {
    return (
      <PageContainer>
        <div className="min-h-96" aria-busy="true" />
      </PageContainer>
    );
  }

  const total = carousel?.slides.length ?? 0;
  const current = carousel?.slides[Math.min(selected, total - 1)];
  const canPost = draft.finalContent.trim().length >= 40;

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col lg:min-h-dvh">
      <div className="sticky top-14 z-20 border-b bg-background/90 backdrop-blur lg:top-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6 lg:px-10">
          <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1">
            <Button variant="ghost" size="icon-sm" asChild>
              <Link href={`/create?draft=${draftId}`} aria-label="Back to the post">
                <ArrowLeft />
              </Link>
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold">{draft.title}</h1>
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {!carousel ? "Carousel" : saving ? "Saving…" : dirty ? "Unsaved changes" : `${total} slide${total === 1 ? "" : "s"} · saved`}
              </p>
            </div>
          </div>
          {carousel ? (
            <div className="ml-auto flex items-center gap-2">
              <ActionButton variant="outline" onClick={() => void download()} icon={Download} busy={exporting} busyLabel={<span className="hidden sm:inline">Exporting…</span>}>
                <span className="hidden sm:inline">Download PDF</span>
              </ActionButton>
              <Button onClick={() => setPublishOpen(true)} disabled={!canPost}>
                <Send /> Post
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      {!carousel || !current ? (
        <PageContainer className="max-w-2xl">
          <div className="rounded-xl border bg-card">
            <div className="border-b px-5 py-4 sm:px-6">
              <h2 className="text-[15px] font-semibold">Turn this post into slides</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                One idea per slide, sized for LinkedIn (1080 × 1350). Only what your post says goes on the slides.
              </p>
            </div>
            <div className="flex flex-col gap-4 px-5 py-5 sm:px-6">
              <p className="line-clamp-4 rounded-lg bg-muted/50 px-3 py-2.5 text-[13px] leading-5 break-words whitespace-pre-wrap text-muted-foreground">
                {draft.finalContent || "This draft has no post text yet."}
              </p>
              {canPost ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[13px]">Number of slides</Label>
                    <ChoiceGroup
                      label="Number of slides"
                      value={slideCount}
                      onChange={setSlideCount}
                      options={["auto", "5", "7", "9"].map((v) => ({ value: v, label: v === "auto" ? "Auto" : v }))}
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <ActionButton
                      onClick={() => void start("ai")}
                      icon={Sparkles}
                      busy={writing}
                      busyLabel="Writing slides…"
                      disabled={!writing && !config.ai.configured}
                      className="sm:flex-1"
                    >
                      Write slides with AI
                    </ActionButton>
                    <Button variant="outline" onClick={() => void start("split")} disabled={writing} className="sm:flex-1">
                      <Scissors /> Split my post into slides
                    </Button>
                  </div>
                  {!config.ai.configured ? (
                    <p className="text-xs text-muted-foreground">AI isn&apos;t configured on the server, so splitting your post is the way to go.</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Splitting keeps your exact wording and is always free; AI condenses it into slide-sized lines.
                      {billing.status ? <span className="block tabular-nums">AI: {allowanceLabel(billing.status, "carousel")}</span> : null}
                    </p>
                  )}
                </>
              ) : (
                <Button asChild>
                  <Link href={`/create?draft=${draftId}`}>Finish the post first</Link>
                </Button>
              )}
            </div>
          </div>
        </PageContainer>
      ) : (
        <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <section aria-label="Preview" className="flex min-w-0 flex-col gap-4">
              <div className="rounded-xl bg-muted/50 p-3 sm:p-6">
                {/* Previous and next sit on either side of the slide. */}
                <div className="mx-auto flex max-w-[620px] items-center gap-2 sm:gap-4">
                  <Button
                    variant="outline"
                    size="icon"
                    className="shrink-0 rounded-full"
                    onClick={() => setSelected((i) => Math.max(0, i - 1))}
                    disabled={selected === 0}
                    aria-label="Previous slide"
                  >
                    <ChevronLeft />
                  </Button>
                  <div ref={previewRef} className="min-w-0 flex-1">
                    {previewWidth > 0 ? (
                      <div className="overflow-hidden rounded-lg shadow-lg ring-1 ring-black/5">
                        <ScaledSlide width={previewWidth} slide={current} index={selected} total={total} design={carousel.design} avatarSrc={avatarSrc} />
                      </div>
                    ) : (
                      <div className="aspect-[4/5]" />
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    className="shrink-0 rounded-full"
                    onClick={() => setSelected((i) => Math.min(total - 1, i + 1))}
                    disabled={selected >= total - 1}
                    aria-label="Next slide"
                  >
                    <ChevronRight />
                  </Button>
                </div>
                <p className="mt-3 text-center text-xs text-muted-foreground tabular-nums">
                  Slide {selected + 1} of {total}
                </p>
              </div>

              <ol className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" aria-label="Slides">
                {carousel.slides.map((slide, i) => (
                  <li key={slide.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelected(i)}
                      aria-label={`Slide ${i + 1}: ${SLIDE_LAYOUT_LABELS[slide.layout]}`}
                      aria-current={i === selected}
                      className={cn(
                        "block overflow-hidden rounded-md ring-offset-2 ring-offset-background transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        i === selected ? "ring-2 ring-brand" : "ring-1 ring-border hover:ring-foreground/30",
                      )}
                    >
                      <ScaledSlide width={88} slide={slide} index={i} total={total} design={carousel.design} avatarSrc={avatarSrc} />
                    </button>
                  </li>
                ))}
                {total < MAX_SLIDES ? (
                  <li className="shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        update((c) => {
                          const slides = [...c.slides];
                          slides.splice(selected + 1, 0, blankSlide("point"));
                          return { ...c, slides };
                        });
                        setSelected(selected + 1);
                        setPanel("slide");
                      }}
                      className="flex h-[110px] w-[88px] flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                    >
                      <Plus className="size-4" /> Add
                    </button>
                  </li>
                ) : null}
              </ol>
            </section>

            <aside aria-label="Edit" className="flex min-w-0 flex-col gap-4">
              <div role="tablist" aria-label="Editor panel" className="grid grid-cols-2 rounded-lg border bg-muted/50 p-0.5">
                {(["slide", "design"] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={panel === key}
                    onClick={() => setPanel(key)}
                    className={cn(
                      "h-8 rounded-md text-[13px] transition-colors",
                      panel === key ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {key === "slide" ? `Slide ${selected + 1}` : "Design"}
                  </button>
                ))}
              </div>

              {panel === "slide" ? (
                <SlideEditor
                  slide={current}
                  index={selected}
                  total={total}
                  onChange={(next) => update((c) => ({ ...c, slides: c.slides.map((s, i) => (i === selected ? next : s)) }))}
                  onMove={(delta) => {
                    const target = selected + delta;
                    if (target < 0 || target >= total) return;
                    update((c) => {
                      const slides = [...c.slides];
                      [slides[selected], slides[target]] = [slides[target]!, slides[selected]!];
                      return { ...c, slides };
                    });
                    setSelected(target);
                  }}
                  onDuplicate={() => {
                    if (total >= MAX_SLIDES) return;
                    update((c) => {
                      const slides = [...c.slides];
                      slides.splice(selected + 1, 0, { ...current, id: newSlideId(), items: [...current.items] });
                      return { ...c, slides };
                    });
                    setSelected(selected + 1);
                  }}
                  onDelete={() => {
                    if (total <= 1) return;
                    update((c) => ({ ...c, slides: c.slides.filter((_, i) => i !== selected) }));
                    setSelected(Math.max(0, selected - 1));
                  }}
                />
              ) : (
                <DesignPanel
                  design={carousel.design}
                  slide={current}
                  avatarSrc={avatarSrc}
                  onChange={(design) => update((c) => ({ ...c, design }))}
                  onRestart={(mode) => setConfirmRestart(mode)}
                  aiConfigured={config.ai.configured}
                  writing={writing}
                />
              )}
            </aside>
          </div>
        </div>
      )}

      {/* Full-size copies of every slide, off screen, for PDF export. */}
      {carousel ? (
        <div aria-hidden className="pointer-events-none fixed top-0 -left-[20000px]">
          {carousel.slides.map((slide, i) => (
            <Slide
              key={slide.id}
              ref={(node) => {
                exportRefs.current[i] = node;
              }}
              slide={slide}
              index={i}
              total={total}
              design={carousel.design}
              avatarSrc={avatarSrc}
            />
          ))}
        </div>
      ) : null}

      <AlertDialog open={confirmRestart !== null} onOpenChange={(open) => !open && setConfirmRestart(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace your slides?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmRestart === "ai" ? "AI writes a new set of slides from your post." : "Your post is split into slides again."} Your edits to the
              current slides are replaced. The design stays the same.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my slides</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const mode = confirmRestart;
                setConfirmRestart(null);
                if (mode) void start(mode);
              }}
            >
              Replace
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CarouselPublishDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        draftId={draftId}
        defaultCaption={draft.finalContent}
        defaultTitle={draft.title}
        slideCount={total}
        exportPdf={async () => {
          if (dirty && carousel) await save(carousel);
          const bytes = await exportPdf();
          if (!bytes) throw new Error("There are no slides to export.");
          return bytes;
        }}
      />
    </div>
  );
}

function SlideEditor({
  slide,
  index,
  total,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
}: {
  slide: CarouselSlide;
  index: number;
  total: number;
  onChange: (slide: CarouselSlide) => void;
  onMove: (delta: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const set = <K extends keyof CarouselSlide>(key: K, value: CarouselSlide[K]) => onChange({ ...slide, [key]: value });
  const titleLabel = slide.layout === "stat" ? "Number" : slide.layout === "quote" ? "Quote" : "Headline";
  const bodyLabel = slide.layout === "stat" ? "What it means" : slide.layout === "quote" ? "Who said it" : "Supporting text";

  return (
    <div className="flex flex-col gap-5 rounded-xl border bg-card p-4">
      <div className="flex flex-col gap-1.5">
        <Label className="text-[13px]">Layout</Label>
        <ChoiceGroup
          label="Layout"
          value={slide.layout}
          onChange={(layout) => onChange({ ...slide, layout, items: layout === "list" && !slide.items.length ? ["", ""] : slide.items })}
          options={SLIDE_LAYOUTS.map((v) => ({ value: v, label: SLIDE_LAYOUT_LABELS[v], description: SLIDE_LAYOUT_HINTS[v] }))}
        />
        <p className="text-xs text-muted-foreground">{SLIDE_LAYOUT_HINTS[slide.layout]}</p>
      </div>

      {slide.layout !== "quote" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="slide-eyebrow" className="text-[13px]">
            Label <span className="font-normal text-muted-foreground">Optional</span>
          </Label>
          <Input id="slide-eyebrow" value={slide.eyebrow} maxLength={80} onChange={(e) => set("eyebrow", e.target.value)} placeholder="e.g. Lesson 1" />
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="slide-title" className="text-[13px]">
          {titleLabel}
        </Label>
        {slide.layout === "stat" ? (
          <Input id="slide-title" value={slide.title} maxLength={24} onChange={(e) => set("title", e.target.value)} placeholder="e.g. 40+" />
        ) : (
          <Textarea id="slide-title" value={slide.title} maxLength={240} rows={2} onChange={(e) => set("title", e.target.value)} />
        )}
      </div>

      {slide.layout === "list" ? (
        <div className="flex flex-col gap-1.5">
          <Label className="text-[13px]">Items</Label>
          <ol className="flex flex-col gap-2">
            {slide.items.map((item, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-4 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                <Input
                  value={item}
                  maxLength={160}
                  aria-label={`Item ${i + 1}`}
                  onChange={(e) => set("items", slide.items.map((v, j) => (j === i ? e.target.value : v)))}
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove item ${i + 1}`}
                  onClick={() => set("items", slide.items.filter((_, j) => j !== i))}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ol>
          {slide.items.length < 6 ? (
            <Button variant="ghost" size="sm" className="self-start" onClick={() => set("items", [...slide.items, ""])}>
              <Plus /> Add item
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="slide-body" className="text-[13px]">
            {bodyLabel} <span className="font-normal text-muted-foreground">Optional</span>
          </Label>
          <Textarea id="slide-body" value={slide.body} maxLength={600} rows={3} onChange={(e) => set("body", e.target.value)} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1 border-t pt-4">
        <Button variant="ghost" size="sm" onClick={() => onMove(-1)} disabled={index === 0}>
          <ChevronLeft /> Move
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onMove(1)} disabled={index >= total - 1}>
          Move <ChevronRight />
        </Button>
        <Button variant="ghost" size="sm" onClick={onDuplicate} disabled={total >= MAX_SLIDES}>
          <Copy /> Duplicate
        </Button>
        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={onDelete} disabled={total <= 1}>
          <Trash2 /> Delete
        </Button>
      </div>
    </div>
  );
}

function DesignPanel({
  design,
  slide,
  avatarSrc,
  onChange,
  onRestart,
  aiConfigured,
  writing,
}: {
  design: CarouselDesign;
  slide: CarouselSlide;
  avatarSrc: string | null;
  onChange: (design: CarouselDesign) => void;
  onRestart: (mode: "ai" | "split") => void;
  aiConfigured: boolean;
  writing: boolean;
}) {
  return (
    <div className="flex flex-col gap-5 rounded-xl border bg-card p-4">
      <div className="flex flex-col gap-2">
        <Label className="text-[13px]">Theme</Label>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-4 gap-2">
          {THEME_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={design.theme === key}
              aria-label={THEMES[key].name}
              title={THEMES[key].name}
              onClick={() => onChange({ ...design, theme: key })}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg p-1 text-[11px] transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring",
                design.theme === key ? "ring-2 ring-brand" : "ring-1 ring-border hover:ring-foreground/30",
              )}
            >
              <span className="block w-full overflow-hidden rounded-md">
                <ScaledSlide width={64} slide={{ ...slide, layout: "cover", title: "Aa", body: "", eyebrow: "" }} index={0} total={1} design={{ ...design, theme: key, showSignature: false, showNumbers: false }} avatarSrc={avatarSrc} />
              </span>
              <span className="truncate">{THEMES[key].name}</span>
            </button>
          ))}
        </div>
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-3.5 py-3">
        <span>
          <span className="block text-[13px] font-medium">Your name and photo</span>
          <span className="block text-xs text-muted-foreground">On every slide, larger on the last</span>
        </span>
        <Switch checked={design.showSignature} onCheckedChange={(v) => onChange({ ...design, showSignature: v })} aria-label="Show name and photo" />
      </label>
      {design.showSignature ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="design-name" className="text-[13px]">
              Name
            </Label>
            <Input id="design-name" value={design.name} maxLength={80} onChange={(e) => onChange({ ...design, name: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="design-handle" className="text-[13px]">
              Line under your name <span className="font-normal text-muted-foreground">Optional</span>
            </Label>
            <Input
              id="design-handle"
              value={design.handle}
              maxLength={80}
              onChange={(e) => onChange({ ...design, handle: e.target.value })}
              placeholder="e.g. Backend engineer · Pune"
            />
          </div>
          <p className="text-xs text-muted-foreground">The photo comes from Preferences or your LinkedIn profile.</p>
        </div>
      ) : null}

      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-3.5 py-3">
        <span className="block text-[13px] font-medium">Slide numbers</span>
        <Switch checked={design.showNumbers} onCheckedChange={(v) => onChange({ ...design, showNumbers: v })} aria-label="Show slide numbers" />
      </label>

      <div className="flex flex-col gap-2 border-t pt-4">
        <p className="text-[13px] font-medium">Start over</p>
        <div className="flex flex-wrap gap-2">
          <ActionButton variant="outline" size="sm" onClick={() => onRestart("ai")} icon={Sparkles} busy={writing} busyLabel="Rewriting…" disabled={!writing && !aiConfigured}>
            Rewrite with AI
          </ActionButton>
          <Button variant="outline" size="sm" onClick={() => onRestart("split")} disabled={writing}>
            <Scissors /> Split post again
          </Button>
        </div>
      </div>
    </div>
  );
}
