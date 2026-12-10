import { randomUUID } from "node:crypto";
import { check, HttpError, rateLimit, requireStudent, route } from "@/lib/api";
import { MAX_UPLOAD_BYTES, sniffImage, sweepOldPhotos } from "@/lib/uploads";

const KINDS = ["timetable", "syllabus", "diary"] as const;

/** Upload a photo (multipart form: `file`, `kind`). The browser never talks to storage directly. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  await rateLimit(db, `upload:${user.id}`, 30, 3600);

  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 100_000) {
    throw new HttpError(413, "Photo is too big (max 5 MB). Try a smaller one.");
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "Send the photo as form data.");
  }
  const kind = String(form.get("kind") ?? "");
  const file = form.get("file");
  if (!KINDS.includes(kind as (typeof KINDS)[number])) throw new HttpError(400, "kind must be timetable, syllabus or diary.");
  if (!(file instanceof File)) throw new HttpError(400, "Attach a photo in `file`.");
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "Photo is too big (max 5 MB). Try a smaller one.");

  const bytes = Buffer.from(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) throw new HttpError(400, "Only JPG, PNG or WEBP photos are supported.");

  const path = `${user.id}/${randomUUID()}.${type.ext}`;
  const stored = await db.storage.from("uploads").upload(path, bytes, { contentType: type.mime, upsert: false });
  if (stored.error) {
    console.error("[uploads]", stored.error);
    throw new HttpError(500, "Could not save the photo.");
  }

  const row = check(
    await db.from("uploads").insert({ user_id: user.id, kind, storage_path: path }).select("id, kind, status, created_at").single(),
    "save the photo",
  );
  await sweepOldPhotos(db, user.id);
  return Response.json({ upload: row }, { status: 201 });
});
