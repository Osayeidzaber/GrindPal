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
    if (!google || !box.current || !CLIENT_ID) return;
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
      theme: "outline",
      size: "large",
      shape: "pill",
      text: "continue_with",
      locale: "en", // match the rest of the page, not the browser language
      width: Math.min(box.current.clientWidth || 400, 400),
    });
  }, [router, onError]);

  if (!CLIENT_ID) return null; // not configured: hide rather than show a broken button

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client?hl=en" strategy="afterInteractive" onReady={() => void setup()} />
      <div ref={box} aria-busy={busy} style={{ minHeight: 44, width: "100%", display: "flex", justifyContent: "center", opacity: busy ? 0.5 : 1 }} />
    </>
  );
}
