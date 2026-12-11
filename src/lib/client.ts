"use client";
import { useCallback, useEffect, useState } from "react";

/** Call our own API. Throws an Error with the server's friendly message. */
export async function api<T = unknown>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const body = init?.body;
  const res = await fetch(path, {
    method: init?.method ?? (body === undefined ? "GET" : "POST"),
    headers: body === undefined || body instanceof FormData ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (path.startsWith("/api/auth/")) store.clear();
  else if (res.ok && init?.method !== "GET" && (init?.method || body !== undefined)) store.forEach((e) => (e.at = 0)); // a write: next mounts refetch
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Something went wrong. Try again.");
  return data as T;
}

// One shared entry per endpoint: components on the same page that load the same URL share a single request
// and see each other's optimistic edits, and returning to a page shows its last data at once while it refreshes.
type Entry = { data: unknown; error: string | null; inflight: Promise<void> | null; at: number; subs: Set<() => void> };
const store = new Map<string, Entry>();
const entry = (key: string) => {
  let e = store.get(key);
  if (!e) store.set(key, (e = { data: null, error: null, inflight: null, at: 0, subs: new Set() }));
  return e;
};
const notify = (e: Entry) => e.subs.forEach((f) => f());
function load(key: string, path: string, method: "GET" | "POST", force = false) {
  const e = entry(key);
  // Mounts within a moment of each other (sibling components, Strict Mode) reuse the same response.
  if (e.inflight || (!force && Date.now() - e.at < 1500)) return;
  e.inflight = api(path, { method }).then(
    (d) => { e.data = d; e.error = null; },
    (err: Error) => { e.error = err.message; },
  ).finally(() => { e.inflight = null; e.at = Date.now(); notify(e); });
}
/** Forget every cached response (on log in / log out, so one account never sees another's data). */
export const clearApiCache = () => store.clear();

/** Load a GET endpoint. `setData` allows optimistic edits; `reload` refetches. */
/** `method: "POST"` is for endpoints that sync state as they load (only /api/game). */
/** `keep: true` keeps showing the previous URL's data while a new one loads (e.g. switching a 14/30-day range). */
export function useApi<T>(path: string | null, method: "GET" | "POST" = "GET", opts?: { keep?: boolean }) {
  const key = path ? `${method} ${path}` : "";
  const [, render] = useState(0);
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
  const e = path ? store.get(key) : undefined;
  const data = (e?.data ?? (opts?.keep ? last : null)) as T | null;
  const error = e?.error ?? null;
  const setData = useCallback((d: T | null) => {
    const x = entry(key);
    x.data = d;
    notify(x);
  }, [key]);
  const reload = useCallback(() => {
    if (path) load(key, path, method, true);
  }, [key, path, method]);
  return { data, error, loading: !data && !error, setData, reload };
}

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`);
