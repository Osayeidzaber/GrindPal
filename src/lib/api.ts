import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { unstable_rethrow } from "next/navigation";
import { createClient, type DB } from "@/lib/supabase/server";
import { AIError } from "@/lib/ai/openrouter";
import { hashSalt } from "@/lib/env";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** The signed-in user and a database client acting as them (Row Level Security enforced). */
export async function requireUser() {
  const db = await createClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) throw new HttpError(401, "Please log in.");
  return { db, user: data.user };
}

/** The shared "Try the demo" student. Everyone in the demo is signed into this one account. */
export function isDemo(user: { email?: string | null; is_anonymous?: boolean }) {
  const demo = process.env.DEMO_EMAIL;
  return !!user.is_anonymous || (!!demo && user.email === demo);
}
/** The one shared fallback demo account (everyone in it sees the same data). */
const isSharedDemo = (user: { email?: string | null }) => !!process.env.DEMO_EMAIL && user.email === process.env.DEMO_EMAIL;
/**
 * Refuse account-level changes in the shared demo: one visitor changing its password or deleting it would lock
 * out everyone else (judges included); renaming it would show their name to every later visitor.
 */
export function forbidDemo(user: { email?: string | null; is_anonymous?: boolean }, what: string) {
  // A visitor's own demo copy may rename itself freely; a password needs a real account; the shared one is locked.
  if (isSharedDemo(user) || (user.is_anonymous && what.includes("password"))) throw new HttpError(403, `The demo is shared, so ${what} is switched off here. Make your own free account to try it.`);
}

export type Role = "student" | "parent" | "teacher";

export type Profile = {
  id: string;
  role: Role;
  nickname: string;
  grade: number | null;
  timezone: string;
  study_start: string;
  onboarded: boolean;
  large_text: boolean;
  high_contrast: boolean;
  reduce_motion: boolean;
  theme: string;
  companion: string;
  companion_name: string | null;
  vibe: string;
  equipped_skin: string | null;
  equipped_theme: string | null;
  equipped_title: string | null;
  friend_code: string;
  avatar?: string | null;
  curriculum?: string | null;
  level?: string | null;
};

const PROFILE_COLS =
  "id, role, nickname, grade, timezone, study_start, onboarded, large_text, high_contrast, reduce_motion, theme, companion, companion_name, vibe, equipped_skin, equipped_theme, equipped_title, friend_code";

export async function getProfile(db: DB, userId: string): Promise<Profile> {
  const load = () => db.from("profiles").select(PROFILE_COLS).eq("id", userId).maybeSingle();
  let { data, error } = await load();
  if (!data && !error) {
    // No row yet (account older than the signup trigger): create a default one.
    const made = await db.rpc("ensure_profile");
    if (made.error) console.error("[profile] ensure", made.error);
    ({ data, error } = await load());
  }
  if (error) console.error("[profile] load", error); // e.g. a column missing because a migration wasn't applied
  if (!data) throw new HttpError(404, "Profile not found.");
  return data as Profile;
}

/** Signed-in STUDENT with their profile. Parent/teacher accounts are refused: they only use /api/family. */
export async function requireStudent() {
  const ctx = await requireUser();
  const profile = await getProfile(ctx.db, ctx.user.id);
  if (profile.role !== "student") throw new HttpError(403, "This is for student accounts.");
  return { ...ctx, profile };
}

/** Signed-in parent or teacher. They see linked students only through guardian_* database functions. */
export async function requireGuardian() {
  const ctx = await requireUser();
  const profile = await getProfile(ctx.db, ctx.user.id);
  if (profile.role !== "parent" && profile.role !== "teacher") throw new HttpError(403, "This is for parent and teacher accounts.");
  return { ...ctx, profile };
}

/** Strips control, zero-width and bidi-override characters (keeps newlines, tabs, any script and maths symbols), deep. */
export function clean(v: unknown): unknown {
  if (typeof v === "string") return v.normalize("NFC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB]/g, "");
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
  return v;
}

export async function parseBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const len = Number(request.headers.get("content-length") ?? 0);
  if (len > 100_000) throw new HttpError(413, "Request is too large.");
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new HttpError(400, "Request body must be JSON.");
  }
  const parsed = schema.safeParse(clean(raw));
  if (!parsed.success) {
    // Our own schema messages ("date as YYYY-MM-DD") read fine; zod's defaults ("Invalid input: expected…") don't.
    const i = parsed.error.issues[0];
    // Array indexes ("0") aren't field names: use the nearest named key.
    const field = String(i.path.findLast((p) => typeof p === "string") ?? "request").replace(/_/g, " ");
    const own = !/^(Invalid|Too (small|big)|Unrecognized|Expected)/.test(i.message);
    const max = i.code === "too_big" && "maximum" in i && i.origin === "string" ? ` It can be at most ${i.maximum} characters.` : "";
    // A whole-body rule (no field) reads fine on its own; "request: …" leaked to students.
    throw new HttpError(400, own ? (i.path.length ? `${field}: ${i.message}` : i.message) : `Check the ${field} field.${max}`);
  }
  return parsed.data;
}

export const uuid = z.uuid();
export function idParam(id: string): string {
  if (!uuid.safeParse(id).success) throw new HttpError(400, "Bad id.");
  return id;
}

/** Wrap a route handler: consistent JSON errors, never leaks internal/database details. */
export function route<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      const res = await fn(...args);
      res.headers.set("Cache-Control", "private, no-store");
      return res;
    } catch (e) {
      unstable_rethrow(e); // let Next.js internal signals through
      if (e instanceof HttpError || e instanceof AIError) {
        return Response.json({ error: e.message }, { status: e.status, headers: { "Cache-Control": "no-store" } });
      }
      console.error("[api]", e);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

/** Throw a generic error on a database error (details go to the server log only). */
export function check<T>(result: { data: T; error: unknown }, what: string): T {
  if (result.error) {
    console.error(`[db] could not ${what}`, result.error);
    throw new HttpError(500, `Could not ${what}.`);
  }
  return result.data;
}

export const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
export const hashed = (s: string) => sha256(hashSalt() + s.toLowerCase());

export function clientIp(request: Request): string {
  // x-real-ip is set by the host (Vercel); x-forwarded-for can carry client-supplied values first.
  return request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
}

/**
 * Foreign keys don't check ownership: make sure every referenced row (subject, task, note…) is the user's own,
 * so nobody can attach data to someone else's records.
 */
export async function assertOwned(db: DB, table: string, userId: string, ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (!unique.length) return;
  const { data, error } = await db.from(table).select("id").eq("user_id", userId).in("id", unique);
  if (error) throw new HttpError(500, "Could not check your data.");
  if ((data ?? []).length !== unique.length) throw new HttpError(400, "Some linked items were not found.");
}

/** Fixed-window rate limit stored in the database (works across Vercel instances). */
export async function rateLimit(db: DB, key: string, max: number, windowSeconds: number) {
  const { data, error } = await db.rpc("hit_rate_limit", { p_key: key, p_max: max, p_window_seconds: windowSeconds });
  if (error) {
    console.error("[rate-limit]", error);
    return; // fail open rather than locking everyone out
  }
  if (data === false) throw new HttpError(429, "Too many attempts. Please wait a few minutes and try again.");
}
