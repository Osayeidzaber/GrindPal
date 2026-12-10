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
  const next = profile?.onboarded ? safeNext(searchParams.get("next")) : "/setup";
  return NextResponse.redirect(new URL(next, origin));
}
