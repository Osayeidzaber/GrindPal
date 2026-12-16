import "server-only";
import { z } from "zod";
import { tokenMeter } from "@/lib/ai/guard";
import { siteUrl, textModels, visionModels, type AITarget } from "@/lib/env";

type ContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string | ContentPart[] };

export class AIError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

/** Hard cap on HTTP calls per feature use: tries, repairs and fallbacks together. */
const MAX_CALLS = 3;
/** A stalled model hands over to the next one instead of using the whole budget. */
const PER_MODEL_MS = 20_000;

function targets(vision: boolean): AITarget[] {
  const list = vision ? visionModels() : textModels();
  if (!list.length) throw new AIError("AI isn't set up: add GEMINI_API_KEY, GROQ_API_KEY or OPENROUTER_API_KEY.", 503);
  return list;
}

/** Pull the first JSON object/array out of a reply (free models often wrap it in ```json fences). */
function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : text).trim();
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.search(/[[{]/);
    const end = Math.max(candidate.lastIndexOf("}"), candidate.lastIndexOf("]"));
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        /* fall through */
      }
    }
    return undefined;
  }
}

class UpstreamError extends Error {
  constructor(public status: number) {
    super(`upstream ${status}`);
  }
}

async function call(target: AITarget, messages: ChatMessage[], json: boolean, maxTokens: number, signal: AbortSignal) {
  const res = await fetch(target.url, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${target.key}`,
      "Content-Type": "application/json",
      ...(target.provider === "openrouter" ? { "HTTP-Referer": siteUrl(), "X-Title": "GrindPal" } : {}),
    },
    body: JSON.stringify({
      model: target.model,
      messages,
      temperature: 0.3,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) {
    console.error("[ai] upstream", res.status, target.provider, target.model, (await res.text().catch(() => "")).slice(0, 300));
    throw new UpstreamError(res.status);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: { total_tokens?: number } };
  const meter = tokenMeter.getStore();
  if (meter) meter.tokens += data.usage?.total_tokens ?? 0;
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new UpstreamError(502);
  return content;
}

function friendly(e: unknown): AIError {
  if (e instanceof AIError) return e;
  if (e instanceof UpstreamError && e.status === 429) return new AIError("The AI is busy right now. Please try again in a minute.", 429);
  if (e instanceof Error && e.name === "TimeoutError") return new AIError("The AI took too long. Please try again.", 504);
  return new AIError("The AI couldn't answer right now. Please try again.", 502);
}

/**
 * Ask for JSON matching `schema`, using at most MAX_CALLS requests:
 * - bad JSON/shape → one repair request to the same model
 * - any provider error (busy, down, bad key, unknown model) → next provider in the chain
 * Never returns unchecked data.
 */
// Study text is shown through KaTeX: ask every text model to wrap maths the way the renderer reads it.
const MATH_RULE = "Reply in the language the student writes in (for example Bangla to a Bangla question), keeping subject terms the student would see in their exam. Write any maths in LaTeX inside $...$ (for example $\\frac{3}{4}$, $x^2$, $\\sqrt{2}$). Never write bare LaTeX without the $ signs. In JSON strings escape each backslash.";
const withMathRule = (messages: ChatMessage[]): ChatMessage[] => {
  const i = messages.findIndex((m) => m.role === "system" && typeof m.content === "string");
  if (i < 0) return [{ role: "system", content: MATH_RULE }, ...messages];
  return messages.map((m, j) => (j === i ? { ...m, content: `${m.content as string}\n\n${MATH_RULE}` } : m));
};

export async function generateJson<T>(opts: {
  schema: z.ZodType<T>;
  messages: ChatMessage[];
  vision?: boolean;
  maxTokens?: number;
}): Promise<T> {
  const models = targets(!!opts.vision);
  const signal = AbortSignal.timeout(55_000);
  const maxTokens = opts.maxTokens ?? 2500;
  let modelIndex = 0;
  opts = { ...opts, messages: opts.vision ? opts.messages : withMathRule(opts.messages) };
  let messages = opts.messages;
  let lastError: unknown = new AIError("The AI reply didn't make sense. Please try again.");

  for (let calls = 0; calls < MAX_CALLS && modelIndex < models.length; calls++) {
    try {
      const content = await call(models[modelIndex], messages, true, maxTokens, AbortSignal.any([signal, AbortSignal.timeout(PER_MODEL_MS)]));
      const parsed = opts.schema.safeParse(extractJson(content));
      if (parsed.success) return parsed.data;
      messages = [
        ...opts.messages,
        { role: "assistant", content: content.slice(0, 4000) },
        {
          role: "user",
          content: `That did not match the required JSON format (${parsed.error.issues
            .slice(0, 4)
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ")}). Reply with ONLY the corrected JSON.`,
        },
      ];
      lastError = new AIError("The AI reply didn't make sense. Please try again.");
    } catch (e) {
      lastError = e;
      if (signal.aborted) break;
      if (e instanceof UpstreamError || (e instanceof Error && e.name === "TimeoutError")) {
        modelIndex++; // a different provider may still work (own key, own limits)
        messages = opts.messages;
        continue;
      }
      break;
    }
  }
  throw friendly(lastError);
}

/** Plain-text reply (study buddy). Falls through the provider chain on any provider error. */
export async function generateText(messages: ChatMessage[], maxTokens = 600, vision = false): Promise<string> {
  messages = withMathRule(messages);
  const models = targets(vision);
  const signal = AbortSignal.timeout(45_000);
  let lastError: unknown;
  for (const model of models.slice(0, MAX_CALLS)) {
    try {
      return (await call(model, messages, false, maxTokens, signal)).trim();
    } catch (e) {
      lastError = e;
      if (!(e instanceof UpstreamError) || signal.aborted) break;
    }
  }
  throw friendly(lastError);
}

export const AI_DISCLAIMER = "AI can make mistakes. Check important details with your notes or teacher.";
