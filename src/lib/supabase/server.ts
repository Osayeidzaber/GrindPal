import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { dbKey, dbUrl, SESSION_COOKIE } from "@/lib/env";

/**
 * Database client for Route Handlers and Server Components. This is the ONLY way the app
 * talks to the database: the browser never gets a database client, URL or key.
 * It acts as the signed-in user, so Row Level Security still applies to every query.
 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(dbUrl(), dbKey(), {
    cookieOptions: { name: SESSION_COOKIE, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(toSet) {
        try {
          toSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, { ...options, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" }),
          );
        } catch {
          // Server Components can't set cookies; the proxy refreshes them on the next request.
        }
      },
    },
  });
}

export type DB = Awaited<ReturnType<typeof createClient>>;
