"use client";

import { useEffect, useState } from "react";
import { AtSign, Check, Copy, Download, ExternalLink, ImageIcon, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { nameFromProfileUrl } from "@/lib/validations/post-form";
import type { EventImage } from "@/types";

/** Longest share link we build; past this LinkedIn may refuse the URL, so the text goes by clipboard only. */
const MAX_SHARE_URL = 7000;

/** LinkedIn's "start a post" box, with the text filled in when it fits in the URL. */
export function linkedInComposeUrl(text: string): string {
  const url = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;
  return url.length <= MAX_SHARE_URL ? url : "https://www.linkedin.com/feed/?shareActive=true";
}

export interface PostPeople {
  thanks: string[];
  mentions: string[];
  organizations: string[];
  profileUrls: string[];
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  content: string;
  images: EventImage[];
  people: PostPeople;
}

function imageFileName(image: EventImage, index: number) {
  const base = image.name.replace(/\.[a-z0-9]+$/i, "").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "photo";
  return `${index + 1}-${base}.jpg`;
}

async function toFile(image: EventImage, index: number): Promise<File> {
  const blob = await (await fetch(image.dataUrl)).blob();
  return new File([blob], imageFileName(image, index), { type: blob.type || "image/jpeg" });
}

function downloadImages(images: EventImage[]) {
  images.forEach((image, i) => {
    // Small gaps so the browser doesn't drop downloads fired in the same tick.
    setTimeout(() => {
      const a = document.createElement("a");
      a.href = image.dataUrl;
      a.download = imageFileName(image, i);
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, i * 250);
  });
}

export function OpenInLinkedInDialog({ open, onOpenChange, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">{open ? <Body {...props} onClose={() => onOpenChange(false)} /> : null}</DialogContent>
    </Dialog>
  );
}

function Body({ content, images, people, onClose }: Omit<Props, "open" | "onOpenChange"> & { onClose: () => void }) {
  const [files, setFiles] = useState<File[] | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const names = [...new Set([...people.thanks, ...people.mentions, ...people.organizations].map((n) => n.trim().replace(/^@+/, "")).filter(Boolean))];
  const shareUrl = linkedInComposeUrl(content);
  const textInUrl = shareUrl.includes("&text=");

  // Phones can hand text and photos to the LinkedIn app through the share sheet.
  // Files are prepared up front because the share call must run straight from the tap.
  useEffect(() => {
    let cancelled = false;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (!touch || typeof navigator.canShare !== "function") return;
    Promise.all(images.map(toFile))
      .then((prepared) => {
        if (cancelled) return;
        setFiles(prepared);
        setCanShareFiles(navigator.canShare(prepared.length ? { files: prepared, text: content } : { text: content }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [images, content]);

  const copyText = () => {
    // Not awaited: the copy must start inside the click, before the new tab takes focus.
    navigator.clipboard
      ?.writeText(content)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };

  const share = () => {
    if (!files) return;
    copyText();
    navigator
      .share(files.length ? { files, text: content } : { text: content })
      .then(onClose)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        toast.error("Couldn't open the share sheet. Use “Open LinkedIn” instead.");
      });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Finish your post in LinkedIn</DialogTitle>
        <DialogDescription>
          LinkedIn&apos;s own post box lets you tag people with @. Your text goes in for you; add your photos and tags there, then post.
        </DialogDescription>
      </DialogHeader>

      <ol className="flex flex-col gap-4 text-sm">
        {images.length > 0 ? (
          <li className="flex flex-col gap-2">
            <p className="flex items-center gap-2 font-medium">
              <ImageIcon className="size-4 text-muted-foreground" /> Photos
            </p>
            <div className="flex flex-wrap gap-1.5">
              {images.map((image) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={image.id} src={image.dataUrl} alt={image.name} className="size-14 rounded-md border object-cover" />
              ))}
            </div>
            {canShareFiles ? (
              <p className="text-xs text-muted-foreground">“Share to LinkedIn” below sends these with your text.</p>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  LinkedIn can&apos;t receive photos through a link. Download them, then use the photo button in LinkedIn&apos;s post box to add them.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="self-start"
                  onClick={() => {
                    downloadImages(images);
                    setDownloaded(true);
                  }}
                >
                  {downloaded ? <Check /> : <Download />}
                  {downloaded ? "Downloaded" : images.length === 1 ? "Download photo" : `Download ${images.length} photos`}
                </Button>
              </>
            )}
          </li>
        ) : null}

        <li className="flex flex-col gap-2">
          <p className="flex items-center gap-2 font-medium">
            <AtSign className="size-4 text-muted-foreground" /> Tag people
          </p>
          {names.length > 0 ? (
            <>
              <p className="text-xs text-muted-foreground">
                In the post, delete each name below and type <span className="font-medium text-foreground">@</span> followed by it, then pick the right
                person or page from LinkedIn&apos;s list.
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {names.map((name) => (
                  <li key={name} className="rounded-md border bg-muted/40 px-2 py-0.5 text-[13px]">
                    @{name}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              Type <span className="font-medium text-foreground">@</span> and a name anywhere in the post, then pick the person from LinkedIn&apos;s list.
            </p>
          )}
          {people.profileUrls.length > 0 ? (
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
              <span className="text-muted-foreground">Check who&apos;s who:</span>
              {people.profileUrls.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline-offset-2 hover:underline"
                >
                  {nameFromProfileUrl(url) || "Profile"}
                  <ExternalLink className="size-3" />
                </a>
              ))}
            </p>
          ) : null}
        </li>

        <li className="rounded-lg bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
          {textInUrl ? "Your text is also copied. " : "This post is too long to send in a link, so your text is copied instead. "}
          If LinkedIn&apos;s box opens empty, click in it and paste (<kbd className="font-sans">Ctrl</kbd>+<kbd className="font-sans">V</kbd>, or long-press
          and Paste on a phone).
        </li>
      </ol>

      <DialogFooter>
        <Button variant="outline" onClick={() => (copyText(), toast.success("Post text copied"))}>
          {copied ? <Check /> : <Copy />}
          Copy text
        </Button>
        {canShareFiles ? (
          <Button onClick={share}>
            <Share2 />
            Share to LinkedIn
          </Button>
        ) : (
          <Button asChild>
            <a href={shareUrl} target="_blank" rel="noreferrer" onClick={copyText} className={cn(!content.trim() && "pointer-events-none opacity-50")}>
              Open LinkedIn <ExternalLink />
            </a>
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
