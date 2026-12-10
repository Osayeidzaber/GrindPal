import Link from "next/link";
import { Pal } from "./pal";

/** Shared body for the 404 and error pages, in the app's dark style. */
export function Oops({ title, body, retry }: { title: string; body: string; retry?: () => void }) {
  return (
    <main className="gp" style={{ display: "grid", placeItems: "center", padding: 24 }}>
      <div className="gp-stack" style={{ maxWidth: 420, gap: 16, textAlign: "center", alignItems: "center" }}>
        <Pal state="thinking" size={96} />
        <h1 className="gp-display">{title}</h1>
        <p className="gp-dim">{body}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
          {retry && <button type="button" className="gp-btn gp-primary" onClick={retry}>Try again</button>}
          <Link href="/dashboard" className={retry ? "gp-btn" : "gp-btn gp-primary"}>Back to Today</Link>
        </div>
      </div>
    </main>
  );
}
