"use client";

/**
 * Vercel functions accept at most 4.5 MB per request, and phone photos are often 3–6 MB. Before uploading, photos
 * are redrawn at most LONG px on the long side as JPEG: usually 300–800 KB, still sharp for handwriting.
 * PDFs and anything that can't be decoded are passed through unchanged (the server checks their size).
 */
const LONG = 2000;
const QUALITY = 0.85;
export const REQUEST_LIMIT = 4_200_000; // bytes per upload request, safely under Vercel's 4.5 MB

export async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, LONG / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1_200_000) return bmp.close(), file; // already small
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", QUALITY));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file; // e.g. HEIC on a browser that can't decode it: let the server answer
  }
}

/** Split files into groups whose total size fits one request, with at most `max` files per group. */
export function batchBySize(files: File[], max: number): File[][] {
  const out: File[][] = [];
  let cur: File[] = [];
  let bytes = 0;
  for (const f of files) {
    if (cur.length && (cur.length >= max || bytes + f.size > REQUEST_LIMIT)) {
      out.push(cur);
      cur = [];
      bytes = 0;
    }
    cur.push(f);
    bytes += f.size;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** A friendly error before sending a file Vercel would reject with a raw 413. */
export function checkSize(file: File, what = "That file") {
  if (file.size > REQUEST_LIMIT) throw new Error(`${what} is ${(file.size / 1e6).toFixed(1)} MB; the limit is 4 MB. Try a smaller file, or photos of the pages instead.`);
}
