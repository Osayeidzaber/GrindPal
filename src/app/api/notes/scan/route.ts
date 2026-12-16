import { z } from "zod";
import { assertOwned, check, clean, HttpError, requireStudent, route, sha256 } from "@/lib/api";
import { AI_DISCLAIMER, generateJson } from "@/lib/ai/openrouter";
import { withAI } from "@/lib/ai/guard";

export const maxDuration = 60;

const MAX_PAGES = 6;

const NoteScan = z.object({
  title: z.string().min(1).max(120),
  subject: z.string().max(60).nullable().optional(),
  topic: z.string().max(80).nullable().optional(),
  content: z.string().min(1).max(12000),
  key_points: z.array(z.string().min(1).max(300)).max(8).default([]),
  key_terms: z.array(z.object({ term: z.string().max(80), meaning: z.string().max(240) })).max(8).default([]),
  cards: z.array(z.object({ front: z.string().min(1).max(300), back: z.string().min(1).max(600) })).max(8).default([]),
  self_check: z.array(z.string().min(1).max(240)).max(3).default([]),
  unclear: z.array(z.string().max(200)).max(10).default([]),
});

function imageMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const form = await request.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  const subjectId = (form.get("subjectId") as string | null) || null;
  if (subjectId && !z.uuid().safeParse(subjectId).success) throw new HttpError(400, "Pick a subject.");
  const subjectName = (clean((form.get("subjectName") as string | null) || "") as string).slice(0, 60);
  if (!files.length) throw new HttpError(400, "Add a photo of your notebook page first.");
  if (files.length > MAX_PAGES) throw new HttpError(400, `Up to ${MAX_PAGES} photos at a time.`);
  if (files.some((f) => f.size > 4_500_000)) throw new HttpError(413, "Photo is too large (max 4.5 MB).");
  if (subjectId) await assertOwned(db, "subjects", user.id, [subjectId]);
  const mine = subjectId ? [] : (check(await db.from("subjects").select("id, name").eq("user_id", user.id), "load subjects") ?? []);
  const names = mine.map((s) => s.name);

  const pages = await Promise.all(files.map(async (f) => {
    const buf = Buffer.from(await f.arrayBuffer());
    const mime = imageMime(buf);
    if (!mime) throw new HttpError(400, "Please upload JPG, PNG or WEBP photos.");
    return { hash: sha256(buf), url: `data:${mime};base64,${buf.toString("base64")}` };
  }));
  const hash = pages.map((p) => p.hash).join(",");

  const { result, cached } = await withAI(
    db,
    user.id,
    "note-scan",
    { hash, s: subjectName, n: names },
    () =>
      generateJson({
        vision: true,
        schema: NoteScan,
        maxTokens: Math.min(8000, 2600 + 800 * pages.length),
        messages: [
            {
              role: "system",
              content: `You transcribe a secondary student's handwritten notebook page${subjectName ? ` for ${subjectName}` : ""} into clean study notes AND its summary and flashcards in ONE single response.
Return ONLY JSON: {"title":"short page title",${names.length ? `"subject":"exactly one of ${JSON.stringify(names)} that this page belongs to, or null",` : ""}"topic":"chapter or topic name or null","content":"clean markdown notes with headings, bullet points, and LaTeX maths wrapped in $...$","key_points":["3-6 short takeaways"],"key_terms":[{"term":"...","meaning":"..."}],"cards":[{"front":"short question/term","back":"short answer"}],"self_check":["2-3 short recall questions"],"unclear":["any unreadable lines"]}.
Keep the student's actual content and formulas accurate; never invent facts that aren't on the page. Escape backslashes in JSON strings.`,
            },
            {
              role: "user",
              content: [
                { type: "text", text: pages.length > 1 ? `These ${pages.length} photos are consecutive pages of one note, in order. Transcribe them into one set of clean study notes with $...$ for any maths formulas.` : "Transcribe this handwritten notebook page into clean study notes with $...$ for any maths formulas." },
                ...pages.map((p) => ({ type: "image_url" as const, image_url: { url: p.url } })),
              ],
            },
          ],
      }),
  );

  const guess = mine.find((s) => s.name.toLowerCase() === result.subject?.toLowerCase());
  return Response.json({ ...result, subject_id: subjectId ?? guess?.id ?? null, cached, disclaimer: AI_DISCLAIMER });
});
