import { HttpError, requireStudent, route, sha256 } from "@/lib/api";
import { withAI } from "@/lib/ai/guard";

export const maxDuration = 60;

const MAX_BYTES = 8 * 1024 * 1024; // ~4 minutes of compressed speech

/** OpenAI Whisper (whisper-large-v3-turbo), hosted free on Groq. */
async function whisper(audio: File, lang?: string): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("no groq key");
  const form = new FormData();
  form.set("file", audio, audio.name || "speech.webm");
  form.set("model", "whisper-large-v3-turbo");
  form.set("response_format", "json");
  if (lang) form.set("language", lang);
  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
  if (!res.ok) throw new Error(`groq ${res.status}`);
  return ((await res.json()) as { text?: string }).text?.trim() ?? "";
}

/** Google Gemini (free tier) as the fallback: audio in, plain transcript out. */
async function gemini(bytes: Buffer, mime: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("no gemini key");
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: "Transcribe this speech exactly, word for word. Reply with the transcript only, no notes." }, { inline_data: { mime_type: mime, data: bytes.toString("base64") } }] }],
    }),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim() ?? "";
}

/**
 * Speech to text for Teach Pal ("say it out loud") and Ask Pal. Audio comes to OUR server, never straight to a provider.
 * Whisper first, Gemini if Whisper fails. Counts against the daily AI allowance; the same recording is answered from cache.
 * The audio is not stored.
 */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof File) || audio.size === 0) throw new HttpError(400, "No recording received.");
  if (audio.size > MAX_BYTES) throw new HttpError(400, "That recording is too long. Keep it under about 4 minutes.");
  if (!/^audio\/|^video\/webm/.test(audio.type)) throw new HttpError(400, "That isn't an audio recording.");
  const lang = String(form?.get("lang") ?? "").slice(0, 2).toLowerCase() || undefined;
  const bytes = Buffer.from(await audio.arrayBuffer());

  const { result: text } = await withAI(db, user.id, "transcribe", sha256(bytes), async () => {
    try {
      return await whisper(audio, lang);
    } catch (e) {
      console.error("[transcribe] whisper failed, trying gemini", (e as Error).message);
      return await gemini(bytes, audio.type.split(";")[0] || "audio/webm");
    }
  });
  if (!text) throw new HttpError(422, "Couldn't hear any words. Try again a bit closer to the mic.");
  return Response.json({ text });
});
