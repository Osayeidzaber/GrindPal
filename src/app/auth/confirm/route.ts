import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "invite", "email_change"];

/**
 * Links in sign-up / password-reset emails point HERE (on our own domain), e.g.
 * {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/setup
 * so users never see the database provider's address.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next") ?? "/dashboard";
  // "/\evil.com" parses as an off-site host in WHATWG URLs, so reject it too.
  const next = nextParam.startsWith("/") && !/^\/[/\\]/.test(nextParam) ? nextParam : "/dashboard"; // same-site only: no "//x" or "/\x"

  if (tokenHash && type && TYPES.includes(type)) {
    const db = await createClient();
    const { error } = await db.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/login?error=link", origin));
}
