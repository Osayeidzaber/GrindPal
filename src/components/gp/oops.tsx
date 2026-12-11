import Link from "next/link";
import { Pal } from "./pal";

/** Shared body for the 404 and error pages (canvas NotFound / ErrorPage boards). */
export function Oops({ code, title, body, detail, retry }: { code?: string; title: string; body: string; detail?: string; retry?: () => void }) {
  return (
    <main className="gp" style={{ display: "grid", placeItems: "center", padding: 24, minHeight: "100dvh" }}>
      <div className="st a" style={{ maxWidth: 480, gap: 16, textAlign: "center", alignItems: "center" }}>
        <Pal state={retry ? "panic" : "sleepy"} size={160} />
        {code && <span className="big" style={{ fontSize: 88 }}>{code}</span>}
        <h1>{title}</h1>
        <p className="dm">{body}</p>
        {detail && <div className="err">{detail}</div>}
        <div className="fx" style={{ justifyContent: "center" }}>
          {retry && <button type="button" className="btn pri" onClick={retry}>Try again</button>}
          <Link href="/dashboard" className={retry ? "btn" : "btn pri"}>Back to Today</Link>
          {!retry && <Link href="/" className="btn">Home page</Link>}
        </div>
      </div>
    </main>
  );
}
