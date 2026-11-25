"use client";

import { SLIDE_HEIGHT, SLIDE_WIDTH } from "./types";

/**
 * Render full-size slide elements to JPEGs and assemble a PDF, one slide per page.
 * LinkedIn shows an uploaded PDF as a swipeable document (carousel) post.
 */
export async function renderCarouselPdf(nodes: HTMLElement[], title: string): Promise<Uint8Array> {
  if (!nodes.length) throw new Error("There are no slides to export.");
  const [{ toJpeg }, { PDFDocument }] = await Promise.all([import("html-to-image"), import("pdf-lib")]);
  await document.fonts?.ready;

  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setCreator("Content Studio");

  for (const node of nodes) {
    const dataUrl = await toJpeg(node, {
      width: SLIDE_WIDTH,
      height: SLIDE_HEIGHT,
      pixelRatio: 1,
      quality: 0.92,
      cacheBust: true,
      // A missing image (e.g. a photo host that blocks this) shouldn't fail the whole export.
      imagePlaceholder: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    });
    const image = await pdf.embedJpg(dataUrl);
    const page = pdf.addPage([SLIDE_WIDTH, SLIDE_HEIGHT]);
    page.drawImage(image, { x: 0, y: 0, width: SLIDE_WIDTH, height: SLIDE_HEIGHT });
  }
  return pdf.save();
}

export function downloadBytes(bytes: Uint8Array, filename: string, type = "application/pdf") {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function bytesToDataUrl(bytes: Uint8Array, type = "application/pdf"): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the file."));
    reader.readAsDataURL(new Blob([bytes as BlobPart], { type }));
  });
}

export function pdfFilename(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "carousel"}.pdf`;
}
