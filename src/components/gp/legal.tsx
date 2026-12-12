import "../../app/landing.css";
import "../../app/landing2.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "./brand";

/** Shared shell for Privacy and Terms: same header as /about, one readable column. */
export function Legal({ title, updated, lede, children }: { title: string; updated: string; lede: string; children: ReactNode }) {
  return (
    <div className="gp lp lp2">
      <header className="lp2-nav">
        <BrandLogo href="/" />
        <div className="lp2-nav-end">
          <Link href="/about" className="lp2-link">How it works & AI</Link>
          <Link href="/dashboard" className="lp2-link">Open the app</Link>
        </div>
      </header>
      <main>
        <article className="lp2-sec legal" style={{ paddingTop: 64 }}>
          <h1 className="lp2-h2">{title}</h1>
          <p className="lp2-lede" style={{ maxWidth: "60ch" }}>{lede}</p>
          <p className="sm dm">Last updated {updated}</p>
          {children}
          <nav className="legal-links sm dm" aria-label="Legal">
            <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/about">How it works &amp; AI</Link>
          </nav>
        </article>
      </main>
    </div>
  );
}
