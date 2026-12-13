import { randomUUID } from "node:crypto";
import { assertOwned, check, HttpError, rateLimit, requireStudent, route } from "@/lib/api";
import { sniffImage } from "@/lib/uploads";
import { DocInput, DOC_SELECT } from "../route";

const MAX = 4_200_000; // Vercel rejects request bodies over 4.5 MB before this code runs

/** Upload a paper file (multipart: `file` + `meta` JSON). PDF, JPG, PNG or WEBP, max 4 MB, stored privately. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  await rateLimit(db, `paper-upload:${user.id}`, 40, 3600);
  if (Number(request.headers.get("content-length") ?? 0) > MAX + 200_000) throw new HttpError(413, "File is too big (max 4 MB).");
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "Send the file as form data.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Attach a file.");
  if (file.size > MAX) throw new HttpError(413, "File is too big (max 4 MB).");
  let metaRaw: unknown;
  try {
    metaRaw = JSON.parse(String(form.get("meta") ?? "{}"));
  } catch {
    throw new HttpError(400, "Bad paper details.");
  }
  const parsed = DocInput.safeParse(metaRaw);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Check the paper details.");
  const meta = parsed.data;
  await assertOwned(db, "subjects", user.id, [meta.subject_id]);

  const bytes = Buffer.from(await file.arrayBuffer());
  const type = bytes.subarray(0, 5).toString("ascii") === "%PDF-" ? { mime: "application/pdf", ext: "pdf" } : sniffImage(bytes);
  if (!type) throw new HttpError(400, "Only PDF, JPG, PNG or WEBP files.");

  const path = `${user.id}/${randomUUID()}.${type.ext}`;
  const stored = await db.storage.from("papers").upload(path, bytes, { contentType: type.mime, upsert: false });
  if (stored.error) {
    console.error("[papers] upload", stored.error);
    throw new HttpError(500, "Could not save the file.");
  }
  const name = file.name.replace(/[^\w.\- ()]/g, "").slice(0, 160) || `paper.${type.ext}`;
  const res = await db.from("study_papers").insert({ ...meta, user_id: user.id, storage_path: path, file_name: name, file_size: file.size, mime: type.mime }).select(DOC_SELECT).single();
  if (res.error) await db.storage.from("papers").remove([path]);
  const doc = check(res, "save the paper");
  return Response.json({ doc }, { status: 201 });
});
