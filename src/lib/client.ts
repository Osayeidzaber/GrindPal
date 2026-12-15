"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/** Call our own API. Throws an Error with the server's friendly message. */
// Session keep-alive. Supabase access tokens last about an hour. If many requests arrive together after the token
// expired (back from sleep, or simply an hour in), each would refresh it with the same refresh token and Supabase
// ends the session for reuse. So: refresh in ONE request before others go out when the last one is old, and ping
// quietly every 10 minutes while the tab is visible.
const STALE_SESSION = 4 * 60_000;
let lastRefresh = Date.now();
let refreshing: Promise<boolean> | null = null;
let leaving = false;
const APP_PAGE = /^\/(dashboard|work|papers|diary|schedule|subjects|tonight|goals|exam|focus|learn|grades|progress|friends|play|settings|study|about|parent-view|family)(\/|$)/;
function keepSession(force = false): Promise<boolean> {
  if (!force && Date.now() - lastRefresh < STALE_SESSION) return Promise.resolve(true);
  refreshing ??= fetch(force ? "/api/auth/session?refresh=1" : "/api/auth/session", { cache: "no-store" })
    .then(async (r) => {
      if (!r.ok) return false;
      const body = (await r.json().catch(() => ({}))) as { signedIn?: boolean };
      if (body.signedIn) lastRefresh = Date.now();
      return Boolean(body.signedIn);
    })
    .catch(() => false)
    .finally(() => { refreshing = null; });
  return refreshing;
}
if (typeof window !== "undefined") {
  // Not forced: the server refreshes only near expiry. Forcing every 4 min made each open tab rotate the refresh
  // token, and two tabs doing it together reused one token, which Supabase treats as theft (sign-out).
  setInterval(() => { if (document.visibilityState === "visible") void keepSession(); }, 4 * 60_000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void keepSession(); });
}

// A double tap on Save/Add sends the same write twice; the second joins the first instead (no duplicate rows).
const writing = new Map<string, Promise<unknown>>();
export function api<T = unknown>(path: string, init?: { method?: string; body?: unknown; read?: boolean }): Promise<T> {
  const method = init?.method ?? (init?.body === undefined ? "GET" : "POST");
  if (method === "GET" || init?.read || init?.body instanceof FormData) return send<T>(path, init);
  const key = `${method} ${path} ${JSON.stringify(init?.body ?? null)}`;
  const same = writing.get(key);
  if (same) return same as Promise<T>;
  const p = send<T>(path, init).finally(() => writing.delete(key));
  writing.set(key, p);
  return p;
}

async function send<T>(path: string, init?: { method?: string; body?: unknown; read?: boolean }): Promise<T> {
  await keepSession();
  const body = init?.body;
  const method = init?.method ?? (body === undefined ? "GET" : "POST");
  // Reads (GET, and the read-only POST loads) may safely run twice; writes never retry, so nothing saves twice.
  const safe = method === "GET" || !!init?.read;
  // AI and photo routes can take up to a minute on the server; plain reads should answer in seconds.
  const limit = method === "GET" ? 20_000 : 75_000;
  let res: Response | undefined;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(path, {
        method,
        headers: body === undefined || body instanceof FormData ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(limit),
      });
      if (safe && attempt === 0 && (res.status === 502 || res.status === 503 || res.status === 504)) throw new Error("retry");
      break;
    } catch (e) {
      if (safe && attempt === 0) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }
      if (res) break; // a second 5xx: report it below
      if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("You're offline. Check your connection and try again.");
      if ((e as Error).name === "TimeoutError") throw new Error("That took too long. Check your connection and try again.");
      throw new Error("Couldn't reach GrindPal. Check your connection and try again.");
    }
  }
  if (!res) throw new Error("Couldn't reach GrindPal. Check your connection and try again.");
  if (res.status === 401 && !path.startsWith("/api/auth/")) {
    const recovered = await keepSession(true);
    if (recovered) {
      res = await fetch(path, {
        method,
        headers: body === undefined || body instanceof FormData ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(limit),
      }).catch(() => res!);
    }
  }
  if (res.status === 401 && !path.startsWith("/api/auth/") && typeof window !== "undefined" && !leaving && APP_PAGE.test(location.pathname)) {
    leaving = true;
    clearAll();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign(`/login?next=${encodeURIComponent(location.pathname + location.hash)}`);
  }
  const data = await res.json().catch(() => ({}));
  if (path.startsWith("/api/auth/")) clearAll();
  else if (res.ok && !init?.read && init?.method !== "GET" && (init?.method || body !== undefined)) afterWrite(); // a write: on-screen data refetches, the rest refetches on its next mount
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Something went wrong. Try again.");
  return data as T;
}

// One shared entry per endpoint: components on the same page that load the same URL share a single request
// and see each other's optimistic edits, and returning to a page shows its last data at once.
// Fresh for FRESH ms: moving between pages costs no requests at all. Older: shown at once, refreshed quietly.
// A write marks everything stale. The cache survives a reload within the tab (sessionStorage) and is wiped on
// sign-in/out, so one account never sees another's data.
const FRESH = 60_000;
const KEEP = 30 * 60_000; // a saved copy older than this isn't shown after a reload
const SAVE_KEY = "gp_api_cache_v1";
type Entry = { data: unknown; error: string | null; inflight: Promise<void> | null; at: number; seq?: number; subs: Set<() => void> };
const store = new Map<string, Entry>();
const entry = (key: string) => {
  let e = store.get(key);
  if (!e) store.set(key, (e = { data: null, error: null, inflight: null, at: 0, subs: new Set() }));
  return e;
};
const notify = (e: Entry) => e.subs.forEach((f) => f());
// The server renders without the saved cache, so a component's hydrating render must too (useSyncExternalStore
// gives false then, true for every later mount), so pages opened by navigation show cached data at once.
const noSub = () => () => {};
if (typeof window !== "undefined") {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY) ?? "{}") as Record<string, { d: unknown; at: number }>;
    for (const [k, v] of Object.entries(saved)) if (Date.now() - v.at < KEEP) Object.assign(entry(k), { data: v.d, at: v.at });
  } catch {}
}
let saveTimer: ReturnType<typeof setTimeout> | undefined;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const out: Record<string, { d: unknown; at: number }> = {};
      store.forEach((e, k) => { if (e.data !== null && e.at) out[k] = { d: e.data, at: e.at }; });
      const text = JSON.stringify(out);
      if (text.length < 2_000_000) sessionStorage.setItem(SAVE_KEY, text);
    } catch {}
  }, 400);
}
function clearAll() {
  store.clear();
  try { sessionStorage.removeItem(SAVE_KEY); } catch {}
}
function load(key: string, path: string, method: "GET" | "POST", force = false) {
  const e = entry(key);
  // A forced load never joins an older in-flight request: that one may predate a write and would land stale.
  if ((e.inflight && !force) || (!force && e.at && Date.now() - e.at < FRESH)) return;
  const seq = (e.seq = (e.seq ?? 0) + 1);
  const p: Promise<void> = api(path, { method, read: true }).then(
    (d) => { if (seq === e.seq) { e.data = d; e.error = null; } },
    (err: Error) => { if (seq === e.seq) e.error = err.message; },
  ).finally(() => {
    if (seq !== e.seq) return; // a newer load owns this entry
    e.inflight = null; e.at = Date.now(); notify(e); persist();
  });
  e.inflight = p;
}
// Debounced so a batch of writes (e.g. Promise.all of PATCHes) refreshes the screen once. GETs never call AI.
let writeTimer: ReturnType<typeof setTimeout> | undefined;
function afterWrite() {
  store.forEach((e) => (e.at = 0));
  persist();
  clearTimeout(writeTimer);
  writeTimer = setTimeout(refreshAll, 300);
}
/** Mark everything stale and re-load whatever is on screen now (e.g. after the account's time zone changed). */
export function refreshAll() {
  store.forEach((e, key) => {
    e.at = 0;
    if (e.subs.size) {
      const [method, ...rest] = key.split(" ");
      load(key, rest.join(" "), method as "GET" | "POST", true);
    }
  });
}

/** Warm the cache for endpoints the next pages will need, when the browser is idle. Costs nothing if fresh. */
export function preload(paths: string[]) {
  if (typeof window === "undefined") return;
  const run = () => paths.forEach((p) => load(`GET ${p}`, p, "GET"));
  const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1200);
}
/** Forget every cached response (on log in / log out, so one account never sees another's data). */

/** Load a GET endpoint. `setData` allows optimistic edits; `reload` refetches. */
/** `method: "POST"` is for endpoints that sync state as they load (only /api/game). */
/** `keep: true` keeps showing the previous URL's data while a new one loads (e.g. switching a 14/30-day range). */
export function useApi<T>(path: string | null, method: "GET" | "POST" = "GET", opts?: { keep?: boolean }) {
  const key = path ? `${method} ${path}` : "";
  const [, render] = useState(0);
  const hydrated = useSyncExternalStore(noSub, () => true, () => false);
  const [last, setLast] = useState<unknown>(null);
  useEffect(() => {
    if (!path) return;
    const e = entry(key);
    const sub = () => {
      render((n) => n + 1);
      if (e.data !== null) setLast(e.data);
    };
    e.subs.add(sub);
    load(key, path, method);
    if (e.data !== null || e.error) sub(); // show what's cached straight away
    return () => {
      e.subs.delete(sub);
    };
  }, [key, path, method]);
  const e = path && hydrated ? store.get(key) : undefined;
  const data = (e?.data ?? (opts?.keep ? last : null)) as T | null;
  const error = e?.error ?? null;
  const setData = useCallback((d: T | null) => {
    const x = entry(key);
    x.data = d;
    notify(x);
    persist();
  }, [key]);
  const reload = useCallback(() => {
    if (path) load(key, path, method, true);
  }, [key, path, method]);
  return { data, error, loading: !data && !error, setData, reload };
}

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`);
