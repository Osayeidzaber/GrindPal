import { z } from "zod";
import { assertOwned, HttpError, requireStudent, route, sha256 } from "@/lib/api";
import { AI_DISCLAIMER, generateJson } from "@/lib/ai/openrouter";
import { withAI } from "@/lib/ai/guard";
import { loadPersona, personalise } from "@/lib/persona";

export const maxDuration = 60;

const NoteScan = z.object({
  title: z.string().min(1).max(120),
  topic: z.string().max(80).nullable().optional(),
  content: z.string().min(1).max(12000),
  key_points: z.array(z.string().min(1).max(260)).max(6).default([]),
  cards: z.array(z.object({ front: z.string().min(1).max(260), back: z.string().min(1).max(400) })).max(6).default([]),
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
  const { db, user, profile } = await requireStudent();
  const form = await request.formData();
  const file = form.get("file");
  const subjectId = (form.get("subjectId") as string | null) || null;
  const subjectName = ((form.get("subjectName") as string | null) || "").slice(0, 60);
  if (!(file instanceof File)) throw new HttpError(400, "Add a photo of your notebook page first.");
  if (file.size > 4_500_000) throw new HttpError(413, "Photo is too large (max 4.5 MB).");
  if (subjectId) await assertOwned(db, "subjects", user.id, [subjectId]);

  const buf = Buffer.from(await file.arrayBuffer());
  const mime = imageMime(buf);
  if (!mime) throw new HttpError(400, "Please upload a JPG, PNG or WEBP photo.");

  const persona = await loadPersona(db, profile);
  const hash = sha256(buf);
  const dataUrl = `data:${mime};base64,${buf.toString("base64")}`;

  const { result, cached } = await withAI(
    db,
    user.id,
    "note-scan",
    { hash, s: subjectName, p: Object.keys(persona.on).sort().join(",") },
    () =>
      generateJson({
        vision: true,
        schema: NoteScan,
        maxTokens: 2600,
        messages: personalise(
          [
            {
              role: "system",
              content: `You transcribe a secondary student's handwritten notebook page${subjectName ? ` for ${subjectName}` : ""} into clean study notes AND extract key points + starter flashcards in ONE single response.
Return ONLY JSON: {"title":"short page title","topic":"chapter or topic name or null","content":"clean markdown notes with headings, bullet points, and LaTeX maths wrapped in $...$","key_points":["3-5 short takeaways"],"cards":[{"front":"short question/term","back":"short answer"}],"unclear":["any unreadable lines"]}.
Keep the student's actual content and formulas accurate; never invent facts that aren't on the page. Escape backslashes in JSON strings.`,
            },
            {
              role: "user",
              content: [
                { type: "text", text: "Transcribe this handwritten notebook page into clean study notes with $...$ for any maths formulas." },
                { type: "image_url", image_url: { url: dataUrl } },
              ],
            },
          ],
          persona.brief,
        ),
      }),
  );

  return Response.json({ ...result, cached, disclaimer: AI_DISCLAIMER });
});
