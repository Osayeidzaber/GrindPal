import "server-only";
import { z } from "zod";
import { openRouterKey, siteUrl, textModels, visionModels } from "@/lib/env";

type ContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string | ContentPart[] };

export class AIError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
/** Hard cap on HTTP calls to OpenRouter per feature use (first try + one repair or one fallback). */
const MAX_CALLS = 2;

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

async function call(model: string, messages: ChatMessage[], json: boolean, maxTokens: number, signal: AbortSignal) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${openRouterKey()}`,
      "Content-Type": "application/json",
      "HTTP-Referer": siteUrl(),
      "X-Title": "GrindPal",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) {
    console.error("[ai] upstream", res.status, model, (await res.text().catch(() => "")).slice(0, 300));
    throw new UpstreamError(res.status);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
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
 * - busy/down (429/5xx) → one try on the next configured model
 * Never returns unchecked data.
 */
export async function generateJson<T>(opts: {
  schema: z.ZodType<T>;
  messages: ChatMessage[];
  vision?: boolean;
  maxTokens?: number;
}): Promise<T> {
  const models = opts.vision ? visionModels() : textModels();
  const signal = AbortSignal.timeout(55_000);
  const maxTokens = opts.maxTokens ?? 2500;
  let modelIndex = 0;
  let messages = opts.messages;
  let lastError: unknown = new AIError("The AI reply didn't make sense. Please try again.");

  for (let calls = 0; calls < MAX_CALLS && modelIndex < models.length; calls++) {
    try {
      const content = await call(models[modelIndex], messages, true, maxTokens, signal);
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
      if (e instanceof UpstreamError && (e.status === 429 || e.status >= 500)) {
        modelIndex++; // try the next model once
        messages = opts.messages;
        continue;
      }
      break; // 4xx (bad key, bad request): retrying won't help
    }
  }
  throw friendly(lastError);
}

/** Plain-text reply (study buddy). One call, one fallback on busy. */
export async function generateText(messages: ChatMessage[], maxTokens = 600): Promise<string> {
  const models = textModels();
  const signal = AbortSignal.timeout(45_000);
  let lastError: unknown;
  for (const model of models.slice(0, MAX_CALLS)) {
    try {
      return (await call(model, messages, false, maxTokens, signal)).trim();
    } catch (e) {
      lastError = e;
      if (!(e instanceof UpstreamError && (e.status === 429 || e.status >= 500))) break;
    }
  }
  throw friendly(lastError);
}

export const AI_DISCLAIMER = "AI can make mistakes. Check important details with your notes or teacher.";
