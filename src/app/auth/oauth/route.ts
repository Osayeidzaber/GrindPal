import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// Google uses POST /api/auth/google instead, so its screen shows our name, not the Supabase address.
const PROVIDERS = ["discord"] as const;
type Provider = (typeof PROVIDERS)[number];

/** Only same-site paths, so a crafted link can't bounce users to another site after login. */
const safeNext = (value: string | null) =>
  value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/dashboard";

/**
 * "Continue with Discord" links here: /auth/oauth?provider=discord&next=/dashboard
 * Supabase stores the PKCE verifier in our httpOnly cookie, then we send the browser to the provider.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const provider = searchParams.get("provider") as Provider | null;
  if (!provider || !PROVIDERS.includes(provider)) return NextResponse.redirect(new URL("/login?error=provider", origin));

  const next = safeNext(searchParams.get("next"));
  const db = await createClient();
  const { data, error } = await db.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
      // Only what login needs: no contacts, no Discord servers.
      scopes: "identify email",
    },
  });
  if (error || !data.url) {
    console.error("[auth] oauth start", provider, error?.message);
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }
  return NextResponse.redirect(data.url);
}
