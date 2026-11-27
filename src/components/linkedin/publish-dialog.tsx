"use client";

import { celebrate } from "@/components/shared/celebration";
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, FlaskConical, ImageIcon, Link2, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useApp } from "@/components/providers/app-provider";
import { useConnectLinkedIn } from "@/hooks/use-connect-linkedin";
import { apiFetch, errorMessage } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { countCharacters, LINKEDIN_POST_LIMIT } from "@/lib/content/text";
import { cn } from "@/lib/utils";
import type { EventImage, PublishedPost } from "@/types";

type Phase =
  | { kind: "review" }
  | { kind: "publishing" }
  | { kind: "done"; post: PublishedPost }
  | { kind: "error"; message: string; code: string };

interface PublishDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  content: string;
  /** Photos attached to the post, in the order they should appear. */
  images: EventImage[];
  /** Saves the current work and returns the draft id (so OAuth redirects lose nothing). */
  ensureSaved: () => Promise<string | null>;
  onPublished: (post: PublishedPost) => void;
}

export function PublishDialog({ open, onOpenChange, ...props }: PublishDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        {/* Content unmounts when closed, so each open starts from a fresh review state. */}
        <PublishBody {...props} onClose={() => onOpenChange(false)} onBusyChange={setBusy} />
      </DialogContent>
    </Dialog>
  );
}

function PublishBody({
  content,
  images,
  ensureSaved,
  onPublished,
  onClose,
  onBusyChange,
}: Omit<PublishDialogProps, "open" | "onOpenChange"> & { onClose: () => void; onBusyChange: (busy: boolean) => void }) {
  const { linkedin, refreshLinkedIn, store } = useApp();
  const [phase, setPhaseState] = useState<Phase>({ kind: "review" });
  const [confirmed, setConfirmed] = useState(false);
  const { connect: connectLinkedIn, connecting } = useConnectLinkedIn();

  const setPhase = (next: Phase) => {
    setPhaseState(next);
    onBusyChange(next.kind === "publishing");
  };

  useEffect(() => {
    void refreshLinkedIn();
  }, [refreshLinkedIn]);

  const characters = countCharacters(content);
  const tooLong = characters > LINKEDIN_POST_LIMIT;
  const empty = !content.trim();
  const simulated = linkedin !== null && !linkedin.configured;
  // LinkedIn rejected the stored token (expired or missing permission): offer to reconnect.
  const tokenRejected = phase.kind === "error" && (phase.code === "LINKEDIN_TOKEN_EXPIRED" || phase.code === "LINKEDIN_PERMISSION");
  const needsConnection = linkedin !== null && linkedin.configured && (!linkedin.connected || tokenRejected);

  const connect = async () => {
    try {
      const draftId = await ensureSaved();
      await connectLinkedIn(draftId ? `/create?draft=${draftId}&publish=1` : "/create");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't start connecting LinkedIn. Please try again."));
    }
  };

  const publish = async () => {
    setPhase({ kind: "publishing" });
    let draftId: string | null = null;
    try {
      draftId = await ensureSaved();
    } catch {
      // Publishing doesn't require a saved draft.
    }
    try {
      const { post } = await apiFetch<{ post: PublishedPost }>("/api/publish", {
        method: "POST",
        json: { content, draftId, images, simulate: simulated, confirmed: true },
      });
      await store.addPublished(post).catch(() => undefined);
      setPhase({ kind: "done", post });
      if (post.status !== "failed") celebrate();
      onPublished(post);
    } catch (error) {
      if (error instanceof ApiError) {
        const failed = (error.details as { post?: PublishedPost } | undefined)?.post;
        if (failed) await store.addPublished(failed).catch(() => undefined);
        if (error.code === "LINKEDIN_TOKEN_EXPIRED" || error.code === "LINKEDIN_NOT_CONNECTED") void refreshLinkedIn();
        setPhase({ kind: "error", message: error.message, code: error.code });
      } else {
        setPhase({ kind: "error", message: errorMessage(error), code: "INTERNAL" });
      }
    }
  };

  const busy = phase.kind === "publishing";
  const imageCount = images.length;
  const photos = `${imageCount} photo${imageCount === 1 ? "" : "s"}`;

  return (
    <>
        {phase.kind === "done" ? (
          <>
            <DialogHeader>
              <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-success/10">
                {phase.post.status === "simulated" ? (
                  <FlaskConical className="size-5 text-success" />
                ) : (
                  <CheckCircle2 className="size-5 text-success" />
                )}
              </div>
              <DialogTitle>{phase.post.status === "simulated" ? "Simulated publish complete" : "Published to LinkedIn"}</DialogTitle>
              <DialogDescription>
                {phase.post.status === "simulated"
                  ? "Nothing was posted. The flow ran end to end and was saved to your history as a simulation. Configure LinkedIn credentials to publish for real."
                  : "Your post is live on your LinkedIn profile."}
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
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{simulated ? "Simulate publishing" : "Publish to LinkedIn"}</DialogTitle>
              <DialogDescription>
                {simulated
                  ? "LinkedIn isn't configured on the server, so this will run a clearly labelled simulation. Nothing will be posted."
                  : "This post will be published publicly to your LinkedIn feed."}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-3">
              {linkedin === null ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Checking your LinkedIn connection…
                </div>
              ) : simulated ? (
                <div className="rounded-lg border border-dashed px-3 py-2.5 text-xs text-muted-foreground">
                  Missing on the server: <span className="font-mono break-all text-foreground">{linkedin.missing.join(", ")}</span>
                </div>
              ) : linkedin.connected && linkedin.profile ? (
                <div className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                  {linkedin.profile.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={linkedin.profile.picture} alt="" className="size-8 rounded-full" />
                  ) : (
                    <div className="size-8 rounded-full bg-muted" />
                  )}
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-medium">{linkedin.profile.name}</p>
                    <p className="text-xs text-muted-foreground">Posting as this account</p>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border px-3 py-3 text-sm">
                  <p className="font-medium">{linkedin.needsReconnect ? "LinkedIn needs permission to post" : "Connect LinkedIn to publish"}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Your draft is saved first, and you&apos;ll come straight back here after authorizing.
                  </p>
                </div>
              )}

              <div className="max-h-48 overflow-y-auto rounded-lg bg-muted/50 px-3 py-2.5 text-[13px] leading-relaxed break-words whitespace-pre-wrap">
                {content || <span className="text-muted-foreground">Nothing to publish yet.</span>}
              </div>
              <p className={cn("text-xs text-muted-foreground tabular-nums", tooLong && "text-destructive")}>
                {characters.toLocaleString()} / {LINKEDIN_POST_LIMIT.toLocaleString()} characters
              </p>

              {imageCount > 0 ? (
                <div className="flex flex-col gap-1.5">
                  <ul className="flex gap-1.5 overflow-x-auto">
                    {images.map((image) => (
                      <li key={image.id} className="size-12 shrink-0 overflow-hidden rounded-md border bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={image.dataUrl} alt={image.name} className="size-full object-cover" />
                      </li>
                    ))}
                  </ul>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ImageIcon className="size-3.5 shrink-0" />
                    {simulated ? `Your ${photos} would be attached to the post.` : `Your ${photos} will be uploaded and attached to the post.`}
                  </p>
                </div>
              ) : null}

              {phase.kind === "error" ? (
                <div role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{phase.message}</span>
                </div>
              ) : null}

              {!needsConnection && linkedin !== null ? (
                <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-0.5 size-4 accent-[var(--brand)]"
                  />
                  <span>
                    {simulated
                      ? "I understand this is a simulation and nothing will be posted."
                      : "I've reviewed this post and want to publish it publicly on LinkedIn."}
                  </span>
                </label>
              ) : null}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              {needsConnection ? (
                <ActionButton onClick={connect} icon={Link2} busy={connecting} busyLabel="Opening LinkedIn…">
                  {linkedin?.needsReconnect || tokenRejected ? "Reconnect LinkedIn" : "Connect LinkedIn"}
                </ActionButton>
              ) : (
                <ActionButton
                  onClick={publish}
                  icon={simulated ? FlaskConical : Send}
                  busy={busy}
                  busyLabel={imageCount > 0 ? "Uploading photos…" : "Publishing…"}
                  disabled={!busy && (!confirmed || tooLong || empty || linkedin === null)}
                >
                  {simulated ? "Run simulated publish" : phase.kind === "error" ? "Try again" : "Publish now"}
                </ActionButton>
              )}
            </DialogFooter>
          </>
        )}
    </>
  );
}
