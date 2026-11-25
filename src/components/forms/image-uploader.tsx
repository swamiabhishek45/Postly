"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ACCEPTED_IMAGE_TYPES, compressImage } from "@/lib/images";
import { MAX_IMAGES } from "@/lib/validations/draft";
import type { EventImage } from "@/types";

export function ImageUploader({ value, onChange }: { value: EventImage[]; onChange: (images: EventImage[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const remaining = MAX_IMAGES - value.length;

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    if (remaining <= 0) {
      toast.error(`You can add up to ${MAX_IMAGES} photos.`);
      return;
    }
    if (list.length > remaining) toast.info(`Only the first ${remaining} photo${remaining === 1 ? "" : "s"} were added.`);

    setBusy(true);
    const added: EventImage[] = [];
    for (const file of list.slice(0, remaining)) {
      try {
        added.push(await compressImage(file));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Couldn't add that image.");
      }
    }
    setBusy(false);
    if (added.length) onChange([...value, ...added]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="button"
        tabIndex={0}
        aria-label="Add event photos"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors outline-none",
          "hover:border-foreground/30 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/40",
          dragging && "border-brand bg-brand-soft",
          remaining <= 0 && "pointer-events-none opacity-50",
        )}
      >
        {busy ? <Loader2 className="size-5 animate-spin text-muted-foreground" /> : <ImagePlus className="size-5 text-muted-foreground" />}
        <p className="text-sm font-medium">{busy ? "Processing…" : "Drop photos or click to upload"}</p>
        <p className="text-xs text-muted-foreground">
          JPEG, PNG, WebP or GIF · up to {MAX_IMAGES} photos · resized in your browser
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {value.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {value.map((image) => (
            <li key={image.id} className="group relative aspect-square overflow-hidden rounded-md border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.dataUrl} alt={image.name} className="size-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(value.filter((i) => i.id !== image.id))}
                aria-label={`Remove ${image.name}`}
                className="absolute top-1 right-1 flex size-7 items-center sm:size-6 justify-center rounded-full bg-black/60 text-white opacity-100 transition-opacity hover:bg-black/80 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
