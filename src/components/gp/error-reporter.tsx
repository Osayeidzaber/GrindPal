"use client";
import { useEffect } from "react";

// Ignore noise we can't act on: extensions, aborted fetches, ResizeObserver chatter.
const NOISE = /ResizeObserver loop|AbortError|chrome-extension:|moz-extension:|safari-extension:|Load failed|NetworkError|Failed to fetch/i;
const sent = new Set<string>();

/** Send one error report to /api/log (at most 8 per page visit, each message once). Never throws. */
export function reportError(kind: "error" | "rejection" | "boundary" | "slow", err: unknown) {
  try {
    const e = err instanceof Error ? err : new Error(typeof err === "string" ? err : JSON.stringify(err)?.slice(0, 300) ?? "unknown");
    const message = `${e.name}: ${e.message}`.slice(0, 500);
    if (NOISE.test(message) || NOISE.test(e.stack ?? "") || sent.has(message) || sent.size >= 8) return;
    sent.add(message);
    const body = JSON.stringify({ kind, message, stack: e.stack?.slice(0, 2000), path: location.pathname.slice(0, 200), ua: navigator.userAgent.slice(0, 200) });
    if (!navigator.sendBeacon?.("/api/log", new Blob([body], { type: "application/json" })))
      void fetch("/api/log", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {}
}

/** Listens for uncaught errors and rejected promises, and for the main thread freezing (the "can't type" glitch). */
export function ErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportError("error", e.error ?? e.message);
    const onReject = (e: PromiseRejectionEvent) => reportError("rejection", e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    // A main-thread block of over a second (while the tab is visible) is a freeze the student feels: report where.
    let obs: PerformanceObserver | undefined;
    try {
      obs = new PerformanceObserver((list) => {
        for (const t of list.getEntries())
          if (t.duration > 1000 && document.visibilityState === "visible") reportError("slow", new Error(`Main thread blocked ${Math.round(t.duration)} ms`));
      });
      obs.observe({ type: "longtask", buffered: false });
    } catch {}
    return () => (window.removeEventListener("error", onError), window.removeEventListener("unhandledrejection", onReject), obs?.disconnect());
  }, []);
  return null;
}
