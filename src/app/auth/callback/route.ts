import { NextResponse, type NextRequest } from "next/server";
import { getProfile } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

// Route files may only export handlers, so this small check is repeated from /auth/oauth.
const safeNext = (value: string | null) =>
  value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/dashboard";

/** Discord sends the user back here with a one-time code; we swap it for a session cookie. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=oauth", origin));

  const db = await createClient();
  const { data, error } = await db.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    console.error("[auth] oauth callback", error?.message);
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }

  // First login with Discord: pick a nickname and grade before anything else.
  const profile = await getProfile(db, data.user.id).catch(() => null);
  // Discord sends its display name as global_name / full_name, not "nickname", so new accounts would all be
  // called "Student". Use the Discord name instead (they can still change it in setup or Settings).
  const meta = data.user.user_metadata ?? {};
  const discordName = String(meta.custom_claims?.global_name ?? meta.full_name ?? meta.name ?? meta.user_name ?? "").trim().slice(0, 40);
  if (profile && !profile.onboarded && profile.nickname === "Student" && discordName) {
    const { error: nameError } = await db.from("profiles").update({ nickname: discordName }).eq("id", data.user.id);
    if (nameError) console.error("[auth] discord nickname", nameError.message);
  }
  const next = profile?.onboarded ? safeNext(searchParams.get("next")) : "/setup";
  return NextResponse.redirect(new URL(next, origin));
}
