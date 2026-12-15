"use client";
import "./study.css";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api, useApi } from "@/lib/client";
import { Bar, Dot, ErrorNote, Skeleton } from "@/components/gp/ui";
import { Empty } from "@/components/gp/empty";
import { Pal } from "@/components/gp/pal";
import { levelName, gradeOf, isDue, type Level } from "@/lib/study";

type Subj = { id: string; name: string; color: string; level: string | null; syllabus_code: string | null; topics: { id: string; status: string }[] };
type Attempt = { id: string; subject_id: string | null; score: number | null; max_score: number; done_on: string };
type Doc = { id: string; subject_id: string };
type Note = { id: string; subject_id: string | null; review_box: number; next_review: string | null };
type Me = { profile: { curriculum?: string | null; level?: string | null; nickname: string } };

const CURR = [
  { id: "cambridge", name: "Cambridge", sub: "O Level, IGCSE, AS & A Level" },
  { id: "edexcel", name: "Pearson Edexcel", sub: "International GCSE, IAL" },
  { id: "national_bd", name: "National curriculum", sub: "SSC, HSC (Bangla / English version)" },
  { id: "ib", name: "IB", sub: "MYP, Diploma" },
  { id: "other", name: "Something else", sub: "Any other system" },
] as const;
const LEVELS_FOR: Record<string, Level[]> = {
  cambridge: ["o_level", "igcse", "as_level", "a_level"],
  edexcel: ["igcse", "as_level", "a_level"],
  national_bd: ["ssc", "hsc"],
  ib: ["ib"],
  other: ["other"],
};
const SWATCH = ["#98E8DE", "#C9B6F2", "#F2A0C8", "#F5C77E", "#9FC5F8", "#B8E986", "#F28B82"];

/** Study space home: pick your track, then a workspace per subject. */
export default function StudyHome() {
  const me = useApi<Me>("/api/me");
  const subs = useApi<{ subjects: Subj[] }>("/api/subjects");
  const atts = useApi<{ papers: Attempt[] }>("/api/papers");
  const docs = useApi<{ docs: Doc[] }>("/api/study-papers");
  const notes = useApi<{ notes: Note[] }>("/api/notes");
  const [err, setErr] = useState<string | null>(null);
  const [editTrack, setEditTrack] = useState(false);
  const [adding, setAdding] = useState(false);

  const p = me.data?.profile;
  const level = p?.level ?? null;
  const showPicker = editTrack || (me.data && (!p?.curriculum || !level));

  const saveTrack = async (body: { curriculum?: string; level?: string }) => {
    try {
      const r = await api<Me>("/api/me", { method: "PATCH", body });
      me.setData({ ...me.data!, profile: { ...me.data!.profile, ...r.profile } });
      if (body.level) setEditTrack(false);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const cards = useMemo(() => (subs.data?.subjects ?? []).map((s) => {
    const mine = (atts.data?.papers ?? []).filter((a) => a.subject_id === s.id && a.score !== null).sort((a, b) => a.done_on.localeCompare(b.done_on));
    const pcts = mine.map((a) => Math.round((100 * (a.score ?? 0)) / a.max_score));
    const avg = pcts.length ? Math.round(pcts.reduce((t, x) => t + x, 0) / pcts.length) : null;
    return {
      s,
      pcts: pcts.slice(-8),
      avg,
      docs: (docs.data?.docs ?? []).filter((d) => d.subject_id === s.id).length,
      due: (notes.data?.notes ?? []).filter((n) => n.subject_id === s.id && isDue(n)).length,
      notes: (notes.data?.notes ?? []).filter((n) => n.subject_id === s.id).length,
    };
  }), [subs.data, atts.data, docs.data, notes.data]);

  const totalDue = cards.reduce((t, c) => t + c.due, 0);
  const done = (atts.data?.papers ?? []).filter((a) => a.subject_id).length;

  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Study </span><span>space</span></h1>
          <span className="dm">
            {subs.loading || (!atts.data && !atts.error) ? "Loading your subjects…" : <>{level ? `${levelName(level)} · ` : ""}{cards.length} subjects · {done} papers sat{totalDue ? ` · ${totalDue} notes due to revise` : ""}</>}
          </span>
        </div>
        <div className="fx">
          {!showPicker && <button type="button" className="btn" onClick={() => setEditTrack(true)}>Change track</button>}
          <button type="button" className="btn" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? "Close" : "Add subject"}</button>
        </div>
      </div>
      <ErrorNote>{err || subs.error}</ErrorNote>

      {showPicker && p && (
        <section className="t">
          <div className="fx" style={{ gap: 16, alignItems: "center" }}>
            <Pal state="welcome" size={64} />
            <div className="st" style={{ gap: 4 }}>
              <h2>What are you sitting?</h2>
              <p className="sm dm">Pal uses this to pick sessions, grade scales and the way papers are named.</p>
            </div>
          </div>
          <span className="lb">Curriculum</span>
          <div className="ss-track">
            {CURR.map((c) => (
              <button key={c.id} type="button" className="ss-pick" aria-pressed={p.curriculum === c.id} onClick={() => saveTrack({ curriculum: c.id })}>
                {c.name}<span className="sm dm">{c.sub}</span>
              </button>
            ))}
          </div>
          {p.curriculum && (
            <>
              <span className="lb">Level</span>
              <div className="ss-track">
                {(LEVELS_FOR[p.curriculum] ?? ["other"]).map((l) => (
                  <button key={l} type="button" className="ss-pick" aria-pressed={level === l} onClick={() => saveTrack({ level: l })}>{levelName(l)}</button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {adding && <AddSubject level={level} onDone={() => (setAdding(false), subs.reload())} onError={setErr} />}

      {subs.loading ? (
        <div className="ss-grid" aria-busy="true" aria-label="Loading subjects">{[0, 1, 2].map((i) => <Skeleton key={i} h={260} />)}</div>
      ) : cards.length === 0 ? (
        <section className="t">
          <Empty mood="thinking" text="No subjects yet. Add your first one: each gets its own space for papers, notes and revision." cta="Add a subject" onClick={() => setAdding(true)} />
        </section>
      ) : (
        <div className="ss-grid">
          {cards.map(({ s, pcts, avg, docs: nd, due, notes: nn }) => {
            const g = avg === null ? null : gradeOf(avg, s.level ?? level);
            const covered = s.topics.filter((t) => t.status === "covered").length;
            return (
              <Link key={s.id} href={`/study/${s.id}`} className="t spot ss-card" transitionTypes={["gp-fwd"]} style={{ viewTransitionName: `subj-${s.id}` }}>
                <div className="fx sp">
                  <div className="st" style={{ gap: 0 }}>
                    <h2 style={{ fontSize: 18, display: "flex", alignItems: "center", gap: 8 }}><Dot color={s.color} />{s.name}</h2>
                    <span className="sm dm">{[levelName(s.level ?? level), s.syllabus_code].filter(Boolean).join(" · ") || "Tap to open"}</span>
                  </div>
                  {g && <span className="tag" style={{ background: s.color, color: "var(--ink)", fontSize: 14 }}>{g.grade}{g.exact ? "" : " ~"}</span>}
                </div>
                <div className="ss-spark" aria-label={pcts.length ? `Last scores: ${pcts.join(", ")} percent` : "No papers sat yet"}>
                  {pcts.length ? pcts.map((x, i) => <i key={i} style={{ height: `${Math.max(8, x)}%`, background: s.color, animationDelay: `${i * 40}ms` }} />) : <span className="sm dm">No papers sat yet. Your score trend shows up here.</span>}
                </div>
                <div className="ss-stats">
                  <div className="ss-stat"><b>{avg === null ? "–" : `${avg}%`}</b><span className="sm dm">paper avg</span></div>
                  <div className="ss-stat"><b>{nd}</b><span className="sm dm">papers kept</span></div>
                  <div className="ss-stat"><b>{s.topics.length ? `${covered}/${s.topics.length}` : nn}</b><span className="sm dm">{s.topics.length ? "topics solid" : "notes"}</span></div>
                </div>
                {s.topics.length > 0 && (
                  <div className="sj-mastery" aria-label={`${Math.round((100 * covered) / s.topics.length)}% of topics solid`}>
                    <span className="sm dm">Topics</span>
                    <Bar percent={(100 * covered) / s.topics.length} color={s.color} />
                    <b className="num sm">{Math.round((100 * covered) / s.topics.length)}%</b>
                  </div>
                )}
                {due > 0 && <span className="tag" style={{ color: "var(--orange)", alignSelf: "flex-start" }}>{due} note{due > 1 ? "s" : ""} due today</span>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AddSubject({ level, onDone, onError }: { level: string | null; onDone: () => void; onError: (e: string) => void }) {
  const [f, setF] = useState({ name: "", code: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return;
    setBusy(true);
    try {
      await api("/api/subjects", { body: { name: f.name.trim(), color: SWATCH[Math.floor(Math.random() * SWATCH.length)], level: level ?? null, syllabus_code: f.code.trim() || null } });
      onDone();
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="t ss-form" onSubmit={submit}>
      <label>Subject<input className="in" required maxLength={60} placeholder="e.g. Physics" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>Syllabus code (optional)<input className="in" maxLength={20} placeholder="e.g. 5054 or 9702" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></label>
      <div className="fx wide"><button className="btn pri" disabled={busy || !f.name.trim()}>{busy ? "Adding…" : "Create space"}</button></div>
    </form>
  );
}
