"use client";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { api } from "@/lib/client";

type Gsi = {
  accounts: {
    id: {
      initialize(o: { client_id: string; nonce: string; callback: (r: { credential: string }) => void; use_fedcm_for_button?: boolean }): void;
      renderButton(el: HTMLElement, o: Record<string, unknown>): void;
    };
  };
};

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/**
 * Google's own "Sign in with Google" button. Google's screen shows GrindPal (our OAuth client),
 * never the database address. The ID token goes to /api/auth/google with the raw nonce.
 */
export function GoogleButton({ onError }: { onError: (msg: string) => void }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const setup = useCallback(async () => {
    const google = (window as unknown as { google?: Gsi }).google;
    // Google sign-in needs a secure context (https or localhost); over plain LAN http (phone testing) skip it.
    if (!google || !box.current || !CLIENT_ID || !window.isSecureContext) return;
    const nonce = crypto.randomUUID() + crypto.randomUUID();
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
    const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");

    google.accounts.id.initialize({
      client_id: CLIENT_ID,
      nonce: hashed, // Google puts the hash in the token; Supabase hashes the raw nonce and compares
      use_fedcm_for_button: true,
      callback: async ({ credential }) => {
        setBusy(true);
        try {
          const r = await api<{ next: string }>("/api/auth/google", { body: { credential, nonce } });
          router.push(r.next);
        } catch (e) {
          onError((e as Error).message);
          setBusy(false);
        }
      },
    });
    google.accounts.id.renderButton(box.current, {
      theme: "filled_black",
      size: "large",
      shape: "pill",
      text: "continue_with",
      locale: "en", // match the rest of the page, not the browser language
      width: Math.min(box.current.clientWidth || 400, 400),
    });
    // Google caps its button at 400x40; stretch the invisible hit area over our whole pill.
    const el = box.current;
    requestAnimationFrame(() => {
      const inner = el.firstElementChild as HTMLElement | null;
      if (!inner) return;
      const r = inner.getBoundingClientRect();
      if (!r.width || !r.height) return;
      inner.style.transform = `scale(${el.clientWidth / r.width}, ${el.clientHeight / r.height})`;
    });
  }, [router, onError]);

  if (!CLIENT_ID) return null; // not configured: hide rather than show a broken button

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client?hl=en" strategy="afterInteractive" onReady={() => void setup()} />
      {/* Our themed pill; Google's real button sits invisibly on top and takes the click. */}
      <div aria-busy={busy} style={{ position: "relative", width: "100%", opacity: busy ? 0.5 : 1 }}>
        <div className="gp-btn" aria-hidden style={{ minHeight: 52, width: "100%", pointerEvents: "none" }}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          Continue with Google
        </div>
        <div
          ref={box}
          // colorScheme: a cross-origin iframe in a dark-scheme page gets an opaque dark backdrop (the "blue box" over our pill).
          style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", opacity: 0.001, overflow: "hidden", borderRadius: 999, colorScheme: "light" }}
        />
      </div>
    </>
  );
}
