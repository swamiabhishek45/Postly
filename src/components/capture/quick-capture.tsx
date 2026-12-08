"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/components/providers/app-provider";
import { errorMessage } from "@/lib/api/client";
import { MOMENT_PROMPTS, momentTitle } from "@/lib/drafts/insights";
import { emptyPostForm } from "@/lib/validations/post-form";

/** Save a moment as an idea draft: just the words, written up later. */
export function useCaptureMoment() {
  const { store, settings } = useApp();
  const router = useRouter();
  return async (text: string, options: { open?: boolean } = {}) => {
    const { avoidPhrases: _a, weeklyGoal: _g, voiceSamples: _v, ...defaults } = settings.defaults;
    const formData = emptyPostForm(defaults);
    formData.experience.whatHappened = text.trim();
    const draft = await store.createDraft({ title: momentTitle(text), eventName: "", formData });
    if (options.open) router.push(`/create?draft=${draft.id}`);
    else
      toast.success("Moment saved", {
        description: "It's in Drafts under Ideas.",
        action: { label: "Write it now", onClick: () => router.push(`/create?draft=${draft.id}`) },
      });
    return draft;
  };
}

/**
 * Plays the transitions.dev "agent is generating this" drawing over the element
 * each time it mounts: a dotted wireframe traced from the box itself, then
 * the real UI behind a scan line. Reduced motion gets a plain fade (the runtime
 * handles that).
 */
function useGenerateOnMount(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    // Hide it before the first paint; the runtime takes over once fonts are in (it measures text lines).
    el.style.visibility = "hidden";
    let cancelled = false;
    let run: { cancel: () => void } | null = null;
    void Promise.all([import("@/lib/ui-generation/ui-generation.js"), document.fonts.ready]).then(([{ generate }]) => {
      if (cancelled) return; // Strict Mode's throwaway first mount lands here
      run = generate(el, { variant: "ui", mode: "skeleton", duration: 2400 });
      el.style.visibility = "";
    });
    return () => {
      cancelled = true;
      run?.cancel();
      el.style.visibility = "";
    };
  }, [enabled]);
  return ref;
}

/**
 * The "what happened?" box: type a moment in a sentence or two and save it.
 * Used as the Home hero and inside the capture sheet.
 */
export function CaptureBox({
  autoFocus,
  onSaved,
  size = "lg",
  generate = false,
  className,
}: {
  autoFocus?: boolean;
  onSaved?: () => void;
  size?: "lg" | "md";
  /** Draw the box in like an agent generating it, on every mount. */
  generate?: boolean;
  className?: string;
}) {
  const generateRef = useGenerateOnMount(generate);
  const capture = useCaptureMoment();
  const [text, setText] = useState("");
  const [prompt, setPrompt] = useState(0);
  const [saving, setSaving] = useState<"save" | "write" | null>(null);
  const ready = text.trim().length >= 3;

  const submit = async (open: boolean) => {
    if (!ready || saving) return;
    setSaving(open ? "write" : "save");
    try {
      await capture(text, { open });
      setText("");
      onSaved?.();
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't save that moment."));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div
      ref={generateRef}
      className={cn(
        "group/capture rounded-[24px] bg-muted/70 p-2 ring-1 ring-black/5 transition-shadow focus-within:ring-foreground/15 dark:ring-white/10",
        className,
      )}
    >
      <div className="rounded-[18px] bg-card shadow-sm ring-1 ring-black/5 dark:ring-white/5">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit(e.metaKey || e.ctrlKey);
            }
          }}
          autoFocus={autoFocus}
          rows={size === "lg" ? 3 : 4}
          maxLength={4000}
          placeholder={MOMENT_PROMPTS[prompt]}
          aria-label="What happened? Describe a moment worth posting about"
          className={cn(
            "resize-none border-0 bg-transparent px-4 pt-4 shadow-none focus-visible:ring-0 dark:bg-transparent",
            size === "lg" ? "min-h-24 text-base sm:text-[17px]" : "min-h-28 text-[15px]",
          )}
        />
        <div className="flex items-center justify-between gap-2 px-2 pb-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => setPrompt((p) => (p + 1 + Math.floor(Math.random() * (MOMENT_PROMPTS.length - 1))) % MOMENT_PROMPTS.length)}
          >
            <Shuffle /> <span className="max-[380px]:hidden">Another question</span>
          </Button>
          <div className="flex items-center gap-1.5">
            <ActionButton
              type="button"
              variant="ghost"
              size="sm"
              busy={saving === "save"}
              busyLabel="Saving…"
              disabled={!ready || saving === "write"}
              onClick={() => void submit(false)}
            >
              Save for later
            </ActionButton>
            <ActionButton
              type="button"
              size="sm"
              className="rounded-full px-3.5"
              icon={ArrowRight}
              busy={saving === "write"}
              busyLabel="Opening…"
              disabled={!ready || saving === "save"}
              onClick={() => void submit(true)}
            >
              Write it
            </ActionButton>
          </div>
        </div>
      </div>
      <p className="hidden px-3 pt-2 pb-0.5 text-xs text-muted-foreground sm:block">
        <kbd className="font-sans">Enter</kbd> saves it as an idea · <kbd className="font-sans">⌘ Enter</kbd> starts writing
      </p>
    </div>
  );
}
