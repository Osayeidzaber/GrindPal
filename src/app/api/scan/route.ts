import { z } from "zod";
import { parseBody, requireStudent, route, sha256 } from "@/lib/api";
import { AI_DISCLAIMER, generateJson } from "@/lib/ai/openrouter";
import { withAI } from "@/lib/ai/guard";
import { syllabusScan, timetableScan, type SyllabusScan, type TimetableScan } from "@/lib/ai/schemas";
import { syllabusReport, timetableReport } from "@/lib/scan-report";
import { discardPhoto, loadUpload } from "@/lib/uploads";

export const maxDuration = 60;

const Body = z.object({ uploadId: z.uuid() });

const PROMPTS = {
  timetable: `You read photos of school class timetables.
Return JSON:
{"image_quality":"clear","classes":[{"subject":"Physics","day":"Mon","start":"08:00","end":"08:45","room":null,"unclear":false}],
 "not_read":[{"what":"Friday column","why":"cut off at the edge of the photo"}]}
Rules:
- One entry per class period. Skip breaks, lunch, assembly and free periods.
- "day": Sun, Mon, Tue, Wed, Thu, Fri or Sat. Times in 24-hour HH:MM.
- Expand obvious short forms (Phy → Physics, Eng → English).
- If a cell is readable but uncertain, give your best guess and set "unclear": true.
- List EVERY part you could not read at all in "not_read", saying what and why (blurry, cut off, glare, handwriting, covered).
- "image_quality": clear | partly_clear | hard_to_read | not_a_match (not a timetable).
- Never invent classes that are not in the photo. Reply with JSON only.`,
  syllabus: `You read photos of school syllabus pages.
Return JSON:
{"image_quality":"clear","subjects":[{"name":"Physics","topics":["Forces","Energy"],"unclear_topics":[]}],
 "not_read":[{"what":"bottom of page","why":"blurry"}]}
Rules:
- Group topics by subject; short topic titles (chapter/unit names) in printed order.
- Topics you read but are unsure of: include them AND list them in "unclear_topics".
- List EVERY part you could not read at all in "not_read", saying what and why.
- "image_quality": clear | partly_clear | hard_to_read | not_a_match (not a syllabus).
- Never invent topics that are not on the page. Reply with JSON only.`,
} as const;

/**
 * Read a timetable or syllabus photo. Returns a DRAFT plus a report of what was read,
 * what wasn't, and what to double-check. Nothing is saved until /api/setup.
 */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const { uploadId } = await parseBody(request, Body);
  const { upload, bytes, dataUrl } = await loadUpload(db, uploadId);
  if (upload.kind === "diary") return Response.json({ error: "Use /api/diary for diary photos." }, { status: 400 });
  const kind = upload.kind;

  await db.from("uploads").update({ status: "processing", error: null }).eq("id", uploadId);
  try {
    // Same photo scanned again → cached result, no AI call.
    const { result, cached } = await withAI(db, user.id, `scan-${kind}`, sha256(bytes), () =>
      generateJson<TimetableScan | SyllabusScan>({
        schema: (kind === "timetable" ? timetableScan : syllabusScan) as z.ZodType<TimetableScan | SyllabusScan>,
        vision: true,
        maxTokens: 3000,
        messages: [
          { role: "system", content: PROMPTS[kind] },
          {
            role: "user",
            content: [
              { type: "text", text: `Read this ${kind} photo.` },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    );

    const report = kind === "timetable" ? timetableReport(result as TimetableScan) : syllabusReport(result as SyllabusScan);
    await db.from("uploads").update({ status: "processed", ai_result: result }).eq("id", uploadId);
    // Privacy: the extracted text is all we need, so the photo itself is deleted.
    await discardPhoto(db, uploadId, upload.storage_path);

    return Response.json({ kind, report, draft: result, cached, disclaimer: AI_DISCLAIMER });
  } catch (e) {
    await db.from("uploads").update({ status: "failed", error: "scan failed" }).eq("id", uploadId);
    throw e;
  }
});
