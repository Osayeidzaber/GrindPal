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
export const openRouterKey = () => required("OPENROUTER_API_KEY");

/** Used to hash IPs/emails for rate limiting, so raw values are never stored. */
export const hashSalt = () => process.env.HASH_SALT ?? "grindpal-dev-salt";

const list = (v: string | undefined, fallback: string[]) =>
  v ? v.split(",").map((s) => s.trim()).filter(Boolean) : fallback;

// Free models change often on OpenRouter: set your own lists in .env (comma separated, tried in order).
export const textModels = () => list(process.env.OPENROUTER_TEXT_MODELS, ["openrouter/free"]);
export const visionModels = () => list(process.env.OPENROUTER_VISION_MODELS, ["openrouter/free"]);

/** AI allowance per user per day, and minimum seconds between two AI calls. */
export const aiDailyLimit = () => Number(process.env.AI_DAILY_LIMIT ?? 40);
export const aiMinGapSeconds = () => Number(process.env.AI_MIN_GAP_SECONDS ?? 4);

export const siteUrl = () =>
  process.env.SITE_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

/** Name of the session cookie. Deliberately generic. */
export const SESSION_COOKIE = "gp_session";
