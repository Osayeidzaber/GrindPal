"use client";
import { MathText } from "@/components/gp/math-text";
import { useState } from "react";
import { api, useApi } from "@/lib/client";

type Saved = { id: string; feature: "coach" | "explain" | "teach" | "exam-plan"; title: string; result: unknown; created_at: string; subjects: { name: string } | null };
const LABEL: Record<Saved["feature"], string> = { coach: "Study plan", explain: "Explained", teach: "Teach Pal", "exam-plan": "Revision plan" };

/** What Pal wrote before, kept on the account. Opening one never calls the AI again. */
export function SavedByPal({ subjectId, feature, title = "Saved by Pal", limit = 6 }: { subjectId?: string; feature?: Saved["feature"]; title?: string; limit?: number }) {
  const qs = new URLSearchParams({ limit: String(limit), ...(subjectId ? { subject: subjectId } : {}), ...(feature ? { feature } : {}) });
  const q = useApi<{ saved: Saved[] }>(`/api/ai/saved?${qs}`);
  const [open, setOpen] = useState<string | null>(null);
  const list = q.data?.saved ?? [];
  return (
    <section className="t sbp">
      <div className="fx sp"><h2>{title}</h2><span className="tag">{list.length}</span></div>
      {!list.length ? (
        <p className="sm dm">{q.loading ? <span className="gp-skel" style={{ display: "block", height: 16, width: "70%", borderRadius: 8 }} aria-label="Loading" /> : "When Pal explains something, marks your teaching or makes a plan for this, it's kept here. Opening it again doesn't use your AI allowance."}</p>
      ) : (
        <ul className="sbp-list">
          {list.map((s) => (
            <li key={s.id}>
              <button type="button" className="sbp-row" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
                <span className={`sbp-k ${s.feature}`}>{LABEL[s.feature]}</span>
                <b>{s.title}</b>
                <small>{new Date(s.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</small>
              </button>
              {open === s.id && (
                <div className="sbp-body">
                  <Body s={s} />
                  <div className="fx sp">
                    <span className="sm dm">Saved answer · AI can make mistakes</span>
                    <button type="button" className="btn" onClick={async () => { await api(`/api/ai/saved?id=${s.id}`, { method: "DELETE" }); q.reload(); }}>Remove</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Body({ s }: { s: Saved }) {
  const r = s.result as Record<string, unknown> | string;
  if (typeof r === "string") return <p className="sbp-text"><MathText>{r}</MathText></p>;
  if (s.feature === "teach") {
    const t = r as { score: number; verdict: string; missing: string[]; followUp: string };
    return <div className="st" style={{ gap: 8 }}><b>{t.score}% · {t.verdict}</b>{t.missing?.length ? <span className="sm">Missing: <MathText>{t.missing.join("; ")}</MathText></span> : null}<span className="sm dm"><MathText>{t.followUp}</MathText></span></div>;
  }
  if (s.feature === "exam-plan") {
    const p = r as { firstStep: string; days: { day: number; topics: string[]; minutes: number; how: string }[] };
    return <div className="st" style={{ gap: 8 }}><b><MathText>{p.firstStep}</MathText></b><ol className="sm" style={{ margin: 0, paddingLeft: 20 }}>{p.days?.slice(0, 7).map((d) => <li key={d.day}>Day {d.day}: {d.topics.join(", ")} · {d.minutes}m</li>)}</ol></div>;
  }
  return <p className="sbp-text">{JSON.stringify(r)}</p>;
}
