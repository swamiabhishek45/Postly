"use client";

import type { EventImage } from "@/types";

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

/**
 * Downscale and re-encode a photo in the browser so drafts stay small.
 * Returns a JPEG data URL with the longest edge at most `maxEdge` px.
 */
export async function compressImage(file: File, maxEdge = 1600, quality = 0.82): Promise<EventImage> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error(`${file.name}: use a JPEG, PNG, WebP or GIF image.`);
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error(`${file.name} is larger than 15 MB.`);
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} couldn't be read as an image.`);
  });
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser couldn't process this image.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return {
    id: crypto.randomUUID(),
    name: file.name,
    dataUrl: canvas.toDataURL("image/jpeg", quality),
  };
}
