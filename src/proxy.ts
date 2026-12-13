import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// App pages that need a signed-in user. (API routes check auth themselves and return 401.)
const PROTECTED = ["/dashboard", "/work", "/papers", "/diary", "/schedule", "/subjects", "/tonight", "/goals", "/exam", "/focus", "/learn", "/grades", "/progress", "/friends", "/play", "/setup", "/settings", "/reset-password", "/parent-view"];
const AUTH_PAGES = ["/login", "/signup"];
// Parent/teacher area. Students are sent away from it; adults are kept inside it.
const FAMILY = "/family";
const SESSION_COOKIE = "gp_session";
// Set only by "Try the demo" (/api/auth/demo), with no expiry: it dies when the browser closes.
const DEMO_COOKIE = "gp_demo";
// Pages where arriving means "I want my own account (or the start page)": a demo session ends here.
const DEMO_EXIT = ["/", "/login", "/signup"];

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

  // Background link prefetches carry no user action: don't touch the session for them. A burst of prefetches
  // arriving just as the access token expires would each try to refresh it with the same refresh token, and
  // Supabase treats that reuse as theft and ends the session (the "randomly logged out" bug). The real
  // navigation that follows runs through here normally and does the one refresh.
  if (request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch" || request.headers.get("sec-purpose")?.includes("prefetch")) {
    return NextResponse.next({ request });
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
  let signedIn = Boolean(data?.claims);

  // The demo is a one-off: it lasts only while the visitor is in it. Going back to the start page, log in or
  // sign up, or coming back after closing the browser, signs the demo out, so nobody lands in it by accident.
  // scope "local" ends only this browser's session; other people trying the demo stay signed in.
  const demoEmail = process.env.DEMO_EMAIL;
  const claims = data?.claims as { email?: string; is_anonymous?: boolean } | undefined;
  const inDemo = !!claims?.is_anonymous || (!!demoEmail && claims?.email === demoEmail);
  if (signedIn && inDemo && (!request.cookies.get(DEMO_COOKIE) || DEMO_EXIT.includes(path))) {
    await supabase.auth.signOut({ scope: "local" });
    signedIn = false;
    response.cookies.set(DEMO_COOKIE, "", { path: "/", maxAge: 0 });
  }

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
