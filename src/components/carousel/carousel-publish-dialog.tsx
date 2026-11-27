"use client";

import { celebrate } from "@/components/shared/celebration";
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, FlaskConical, Link2, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApp } from "@/components/providers/app-provider";
import { useConnectLinkedIn } from "@/hooks/use-connect-linkedin";
import { apiFetch, errorMessage } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { bytesToDataUrl } from "@/lib/carousel/export";
import { countCharacters, LINKEDIN_POST_LIMIT } from "@/lib/content/text";
import { cn } from "@/lib/utils";
import type { PublishedPost } from "@/types";

type Phase =
  | { kind: "review" }
  | { kind: "working"; step: "pdf" | "upload" }
  | { kind: "done"; post: PublishedPost }
  | { kind: "error"; message: string; code: string };

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draftId: string;
  defaultCaption: string;
  defaultTitle: string;
  slideCount: number;
  exportPdf: () => Promise<Uint8Array>;
}

export function CarouselPublishDialog({ open, onOpenChange, ...props }: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        {open ? <Body {...props} onClose={() => onOpenChange(false)} onBusyChange={setBusy} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Body({
  draftId,
  defaultCaption,
  defaultTitle,
  slideCount,
  exportPdf,
  onClose,
  onBusyChange,
}: Omit<Props, "open" | "onOpenChange"> & { onClose: () => void; onBusyChange: (busy: boolean) => void }) {
  const { linkedin, refreshLinkedIn, store } = useApp();
  const { connect, connecting } = useConnectLinkedIn();
  const [caption, setCaption] = useState(defaultCaption);
  const [title, setTitle] = useState(defaultTitle);
  const [confirmed, setConfirmed] = useState(false);
  const [phase, setPhaseState] = useState<Phase>({ kind: "review" });

  useEffect(() => {
    void refreshLinkedIn();
  }, [refreshLinkedIn]);

  const setPhase = (next: Phase) => {
    setPhaseState(next);
    onBusyChange(next.kind === "working");
  };

  const simulated = linkedin !== null && !linkedin.configured;
  const tokenRejected = phase.kind === "error" && (phase.code === "LINKEDIN_TOKEN_EXPIRED" || phase.code === "LINKEDIN_PERMISSION");
  const needsConnection = linkedin !== null && linkedin.configured && (!linkedin.connected || tokenRejected);
  const characters = countCharacters(caption);
  const tooLong = characters > LINKEDIN_POST_LIMIT;
  const busy = phase.kind === "working";

  const publish = async () => {
    try {
      setPhase({ kind: "working", step: "pdf" });
      const bytes = await exportPdf();
      const dataUrl = await bytesToDataUrl(bytes);
      setPhase({ kind: "working", step: "upload" });
      const { post } = await apiFetch<{ post: PublishedPost }>("/api/publish", {
        method: "POST",
        json: { content: caption, draftId, document: { title: title.trim() || "Carousel", dataUrl }, simulate: simulated, confirmed: true },
      });
      await store.addPublished(post).catch(() => undefined);
      setPhase({ kind: "done", post });
      if (post.status !== "failed") celebrate();
    } catch (error) {
      if (error instanceof ApiError) {
        const failed = (error.details as { post?: PublishedPost } | undefined)?.post;
        if (failed) await store.addPublished(failed).catch(() => undefined);
        if (error.code === "LINKEDIN_TOKEN_EXPIRED" || error.code === "LINKEDIN_NOT_CONNECTED") void refreshLinkedIn();
        setPhase({ kind: "error", message: error.message, code: error.code });
      } else {
        setPhase({ kind: "error", message: errorMessage(error, "Couldn't create the carousel PDF."), code: "INTERNAL" });
      }
    }
  };

  if (phase.kind === "done") {
    const sim = phase.post.status === "simulated";
    return (
      <>
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-success/10">
            {sim ? <FlaskConical className="size-5 text-success" /> : <CheckCircle2 className="size-5 text-success" />}
          </div>
          <DialogTitle>{sim ? "Simulated publish complete" : "Carousel posted"}</DialogTitle>
          <DialogDescription>
            {sim
              ? "Nothing was posted. LinkedIn isn't configured on the server, so this ran as a simulation."
              : "Your carousel is live. LinkedIn can take a minute to finish processing the slides."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {phase.post.postUrl ? (
            <Button asChild>
              <a href={phase.post.postUrl} target="_blank" rel="noreferrer">
                View on LinkedIn <ExternalLink />
              </a>
            </Button>
          ) : null}
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{simulated ? "Simulate posting this carousel" : "Post carousel to LinkedIn"}</DialogTitle>
        <DialogDescription>
          {slideCount} slide{slideCount === 1 ? "" : "s"} as a PDF document post, with your caption above it.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="carousel-caption" className="text-[13px]">
            Caption
          </Label>
          <Textarea id="carousel-caption" value={caption} rows={5} onChange={(e) => setCaption(e.target.value)} className="max-h-56" />
          <p className={cn("text-xs text-muted-foreground tabular-nums", tooLong && "text-destructive")}>
            {characters.toLocaleString()} / {LINKEDIN_POST_LIMIT.toLocaleString()} characters
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="carousel-title" className="text-[13px]">
            Document title
          </Label>
          <Input id="carousel-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          <p className="text-xs text-muted-foreground">LinkedIn shows this above the slides.</p>
        </div>

        {linkedin === null ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Checking your LinkedIn connection…
          </p>
        ) : needsConnection ? (
          <div className="rounded-lg border px-3 py-3 text-sm">
            <p className="font-medium">{linkedin.needsReconnect || tokenRejected ? "LinkedIn needs permission to post" : "Connect LinkedIn to post"}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">We ask for permission to post on your behalf. You always confirm first.</p>
          </div>
        ) : null}

        {phase.kind === "error" && !needsConnection ? (
          <div role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 break-words">{phase.message}</span>
          </div>
        ) : null}

        {!needsConnection && linkedin !== null ? (
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-4 accent-[var(--brand)]" />
            <span>
              {simulated ? "I understand this is a simulation and nothing will be posted." : "I've checked every slide and want to post this publicly on LinkedIn."}
            </span>
          </label>
        ) : null}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        {needsConnection ? (
          <Button
            onClick={() => connect(`/carousel?draft=${draftId}`).catch((error) => toast.error(errorMessage(error, "Couldn't start connecting LinkedIn.")))}
            disabled={connecting}
          >
            {connecting ? <Loader2 className="animate-spin" /> : <Link2 />}
            {linkedin?.needsReconnect || tokenRejected ? "Reconnect LinkedIn" : "Connect LinkedIn"}
          </Button>
        ) : (
          <Button onClick={() => void publish()} disabled={!confirmed || busy || tooLong || !caption.trim() || linkedin === null}>
            {busy ? <Loader2 className="animate-spin" /> : simulated ? <FlaskConical /> : <Send />}
            {phase.kind === "working"
              ? phase.step === "pdf"
                ? "Creating PDF…"
                : "Uploading slides…"
              : simulated
                ? "Run simulated post"
                : phase.kind === "error"
                  ? "Try again"
                  : "Post now"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
