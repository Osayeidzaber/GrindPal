import "server-only";

// All secrets and the database address are SERVER-ONLY (no NEXT_PUBLIC_ prefix),
// so the browser never learns where the data lives or which provider it is.

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

export const dbUrl = () => required("SUPABASE_URL");
export const dbKey = () => required("SUPABASE_PUBLISHABLE_KEY");
/** Used to hash IPs/emails for rate limiting, so raw values are never stored. */
export const hashSalt = () => process.env.HASH_SALT ?? "grindpal-dev-salt";

/**
 * AI providers. All speak the OpenAI chat-completions format, so adding one is one line here.
 * A provider is only used when its key is set.
 */
const PROVIDERS = {
  gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", keyVar: "GEMINI_API_KEY" },
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", keyVar: "GROQ_API_KEY" },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", keyVar: "OPENROUTER_API_KEY" },
  github: { url: "https://models.github.ai/inference/chat/completions", keyVar: "GITHUB_MODELS_TOKEN" },
  cerebras: { url: "https://api.cerebras.ai/v1/chat/completions", keyVar: "CEREBRAS_API_KEY" },
  mistral: { url: "https://api.mistral.ai/v1/chat/completions", keyVar: "MISTRAL_API_KEY" },
} as const;

export type AITarget = { provider: string; model: string; url: string; key: string };

// Tried in order: Gemini first, then Groq, then Cerebras, OpenRouter's free pool last.
// Model ids checked against each provider's /models on 2026-12-10; override with AI_TEXT_MODELS / AI_VISION_MODELS.
const DEFAULT_TEXT = ["gemini:gemini-3.5-flash-lite", "groq:openai/gpt-oss-120b", "cerebras:gpt-oss-120b", "openrouter:openrouter/free"];
const DEFAULT_VISION = ["gemini:gemini-3.5-flash", "gemini:gemini-3.5-flash-lite", "groq:qwen/qwen3.8-27b", "openrouter:openrouter/free"];

/** "provider:model" entries; an entry without a known provider prefix is an OpenRouter model id. */
function chain(envValue: string | undefined, fallback: string[]): AITarget[] {
  const entries = envValue ? envValue.split(",").map((s) => s.trim()).filter(Boolean) : fallback;
  return entries.flatMap((entry) => {
    const i = entry.indexOf(":");
    const name = i > 0 ? entry.slice(0, i) : "";
    const known = name in PROVIDERS;
    const provider = (known ? name : "openrouter") as keyof typeof PROVIDERS;
    const model = known ? entry.slice(i + 1) : entry;
    const key = process.env[PROVIDERS[provider].keyVar];
    return key ? [{ provider, model, url: PROVIDERS[provider].url, key }] : [];
  });
}

export const textModels = () => chain(process.env.AI_TEXT_MODELS, DEFAULT_TEXT);
export const visionModels = () => chain(process.env.AI_VISION_MODELS, DEFAULT_VISION);

/** AI allowance per user per day, and minimum seconds between two AI calls. */
export const aiDailyLimit = () => Number(process.env.AI_DAILY_LIMIT ?? 40);
export const aiMinGapSeconds = () => Number(process.env.AI_MIN_GAP_SECONDS ?? 4);

export const siteUrl = () =>
  process.env.SITE_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

/** Name of the session cookie. Deliberately generic. */
export const SESSION_COOKIE = "gp_session";
