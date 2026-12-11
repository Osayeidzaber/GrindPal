import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// App pages that need a signed-in user. (API routes check auth themselves and return 401.)
const PROTECTED = ["/dashboard", "/work", "/papers", "/diary", "/schedule", "/subjects", "/tonight", "/goals", "/exam", "/focus", "/learn", "/grades", "/progress", "/friends", "/play", "/setup", "/settings", "/reset-password"];
const AUTH_PAGES = ["/login", "/signup"];
// Parent/teacher area. Students are sent away from it; adults are kept inside it.
const FAMILY = "/family";
const SESSION_COOKIE = "gp_session";

/** Block cross-site form/fetch posts to the API (CSRF). Browsers always send Origin on these. */
function crossSite(request: NextRequest): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (path.startsWith("/api/") && crossSite(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let response = NextResponse.next({ request });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response; // not configured yet: let routes report the problem

  const supabase = createServerClient(url, key, {
    cookieOptions: { name: SESSION_COOKIE, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet) {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, { ...options, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" }),
        );
      },
    },
  });

  // Validates and refreshes the session. Nothing may run between client creation and this call.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  const redirect = (to: string) => {
    const target = request.nextUrl.clone();
    target.pathname = to;
    target.search = to === "/login" ? `?next=${encodeURIComponent(path)}` : "";
    const res = NextResponse.redirect(target);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  const under = (p: string) => path === p || path.startsWith(p + "/");
  if (!signedIn && (PROTECTED.some(under) || under(FAMILY))) return redirect("/login");
  if (signedIn) {
    // Routing hint only: the database role (profiles.role) is what the API and RLS functions enforce.
    const meta = (data?.claims as { user_metadata?: { role?: string } } | undefined)?.user_metadata;
    const adult = meta?.role === "parent" || meta?.role === "teacher";
    const home = adult ? FAMILY : "/dashboard";
    if (AUTH_PAGES.includes(path)) return redirect(home);
    if (adult && PROTECTED.some(under)) return redirect(FAMILY);
    if (!adult && under(FAMILY)) return redirect("/dashboard");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|logo.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
