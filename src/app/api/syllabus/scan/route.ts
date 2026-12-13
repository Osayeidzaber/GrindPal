import { z } from "zod";
import { check, HttpError, rateLimit, requireStudent, route, sha256 } from "@/lib/api";
import { AI_DISCLAIMER, generateJson, type ChatMessage } from "@/lib/ai/openrouter";
import { withAI } from "@/lib/ai/guard";
import { chapterScan, type ChapterScan } from "@/lib/ai/schemas";
import { MAX_UPLOAD_BYTES, sniffImage } from "@/lib/uploads";

export const maxDuration = 60;

const MAX_PDF = 4_200_000; // Vercel caps a request at 4.5 MB
const MAX_PHOTOS = 6;

const PROMPT = `You read a school syllabus / specification for ONE subject and list its chapters in order.
Return JSON:
{"image_quality":"clear","chapters":[{"title":"Forces and motion","topics":["Speed and velocity","Newton's laws"],"unclear":false}],
 "not_read":[{"what":"page 3","why":"blurry"}]}
Rules:
- Chapters (units/sections) in printed order; short titles without numbering ("1.2", "Unit 3:").
- "topics": the sub-topics printed under that chapter (short titles), or [] if none.
- If a title is readable but uncertain, give your best guess and set "unclear": true.
- Skip assessment info, grade descriptors, practical lists and admin pages.
- List EVERY part you could not read at all in "not_read", saying what and why.
- "image_quality": clear | partly_clear | hard_to_read | not_a_match (not a syllabus).
- Never invent chapters that are not on the page. Reply with JSON only.`;

const Text = z.string().trim().min(20).max(20_000);

/**
 * POST /api/syllabus/scan (multipart): `subjectId`, then either up to 6 `file` photos (JPG/PNG/WEBP, 5 MB each),
 * one PDF `file` (4 MB), or a pasted `text`. Returns a DRAFT chapter list to check; save with POST /api/chapters.
 * Files are read in memory and never stored (same privacy rule as photo scans).
 */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  await rateLimit(db, `upload:${user.id}`, 30, 3600);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES * MAX_PHOTOS + 200_000) throw new HttpError(413, "Too big. Send fewer or smaller photos.");
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "Send the syllabus as form data.");
  }
  const subjectId = z.uuid().safeParse(String(form.get("subjectId") ?? ""));
  if (!subjectId.success) throw new HttpError(400, "Pick a subject.");
  const subject = check(await db.from("subjects").select("id, name").eq("id", subjectId.data).eq("user_id", user.id).maybeSingle(), "load the subject");
  if (!subject) throw new HttpError(400, "Some linked items were not found.");

  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  const parts: ChatMessage["content"] = [{ type: "text", text: `Subject: ${subject.name}. Read this syllabus and list its chapters.` }];
  const hashes: string[] = [];
  let vision = false;

  if (files.length) {
    if (files.length > MAX_PHOTOS) throw new HttpError(400, `Up to ${MAX_PHOTOS} photos at a time.`);
    for (const f of files) {
      const bytes = Buffer.from(await f.arrayBuffer());
      const isPdf = bytes.subarray(0, 5).toString("ascii") === "%PDF-";
      if (isPdf && files.length > 1) throw new HttpError(400, "Send one PDF on its own.");
      if (isPdf ? bytes.length > MAX_PDF : bytes.length > MAX_UPLOAD_BYTES) throw new HttpError(413, isPdf ? "PDF is too big (max 4 MB). Try photos of the pages instead." : "Photo is too big (max 5 MB).");
      const mime = isPdf ? "application/pdf" : sniffImage(bytes)?.mime;
      if (!mime) throw new HttpError(400, "Only PDF, JPG, PNG or WEBP.");
      hashes.push(sha256(bytes));
      parts.push({ type: "image_url", image_url: { url: `data:${mime};base64,${bytes.toString("base64")}` } });
    }
    vision = true;
  } else {
    const text = Text.safeParse(String(form.get("text") ?? ""));
    if (!text.success) throw new HttpError(400, "Attach the syllabus (PDF or photos) or paste its contents.");
    hashes.push(sha256(text.data));
    parts.push({ type: "text", text: text.data });
  }

  const { result, cached } = await withAI(db, user.id, "syllabus-chapters", `${subject.name}:${hashes.join(",")}`, () =>
    generateJson<ChapterScan>({
      schema: chapterScan as z.ZodType<ChapterScan>,
      vision,
      maxTokens: 4000,
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content: vision ? parts : parts.map((p) => (p.type === "text" ? p.text : "")).join("\n\n") },
      ],
    }),
  );

  const status = result.image_quality === "not_a_match" || !result.chapters.length ? "retake" : result.not_read.length || result.chapters.some((c) => c.unclear) ? "check" : "complete";
  return Response.json({
    subjectId: subject.id,
    draft: result.chapters.map(({ title, topics, unclear }) => ({ title, topics, unclear: !!unclear })),
    report: { status, read: result.chapters.length, notRead: result.not_read },
    cached,
    disclaimer: AI_DISCLAIMER,
  });
});
