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
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Something went wrong. Try again.");
  return data as T;
}

/** Load a GET endpoint. `setData` allows optimistic edits; `reload` refetches. */
/** `method: "POST"` is for endpoints that sync state as they load (only /api/game). */
export function useApi<T>(path: string | null, method: "GET" | "POST" = "GET") {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>(path, { method }).then(
      (d) => live && (setData(d), setError(null)),
      (e: Error) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, [path, method, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading: !data && !error, setData, reload };
}

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`);
