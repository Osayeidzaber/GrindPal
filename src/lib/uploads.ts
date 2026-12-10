import "server-only";
import { check, HttpError } from "@/lib/api";
import type { DB } from "@/lib/supabase/server";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Identify an image by its first bytes (never trust the file name or the browser's type). */
export function sniffImage(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

/** Load an uploaded photo the user owns, as bytes + a data URL for the vision model. */
export async function loadUpload(db: DB, uploadId: string, expectKind?: "timetable" | "syllabus" | "diary") {
  const upload = check(
    await db.from("uploads").select("id, kind, storage_path, status").eq("id", uploadId).maybeSingle(),
    "load the photo",
  );
  if (!upload) throw new HttpError(404, "Photo not found.");
  if (expectKind && upload.kind !== expectKind) throw new HttpError(400, `That photo was uploaded as a ${upload.kind}, not a ${expectKind}.`);
  if (!upload.storage_path) throw new HttpError(410, "That photo was already processed and deleted. Upload it again.");

  const file = await db.storage.from("uploads").download(upload.storage_path);
  if (file.error || !file.data) throw new HttpError(404, "Photo not found.");
  const bytes = Buffer.from(await file.data.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new HttpError(400, "That file is not a supported image.");
  return {
    upload: upload as { id: string; kind: "timetable" | "syllabus" | "diary"; storage_path: string },
    bytes,
    dataUrl: `data:${kind.mime};base64,${bytes.toString("base64")}`,
  };
}

/** Privacy: once a photo has been read, delete the image and keep only the extracted text. */
export async function discardPhoto(db: DB, uploadId: string, storagePath: string) {
  const { error } = await db.storage.from("uploads").remove([storagePath]);
  if (error) {
    console.error("[uploads] delete", error);
    return;
  }
  await db.from("uploads").update({ storage_path: "" }).eq("id", uploadId);
}

/**
 * finding DB2: photos that were never scanned (or whose scan failed and was never retried) stayed in storage
 * forever. Each new upload clears this student's own photos older than a day. Rows stay for history.
 * shortcut: only runs when the student uploads again; a scheduled sweep would also catch students who never return.
 */
export async function sweepOldPhotos(db: DB, userId: string) {
  const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data, error } = await db.from("uploads").select("id, storage_path").eq("user_id", userId).neq("storage_path", "").lt("created_at", cutoff).limit(20);
  if (error) return console.error("[uploads] sweep", error);
  for (const u of data ?? []) await discardPhoto(db, u.id, u.storage_path);
}
