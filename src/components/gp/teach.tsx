"use client";
import { MathText } from "@/components/gp/math-text";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { MicButton } from "./mic";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { Pal, type PalState } from "./pal";
import { Select } from "./select";
import { ErrorNote, Ring, Pending } from "./ui";
import SpringCheck from "@/components/rb/SpringCheck";
import StatusMark from "@/components/rb/StatusMark";

type Topic = { id: string; title: string; status: "not_started" | "in_progress" | "covered" };
type Subjects = { subjects: { id: string; name: string; color: string; topics: Topic[] }[] };
type Feedback = {
  score: number; verdict: string; gotRight: string[]; missing: string[];
  wrong: { said: string; fix: string }[]; cards: { front: string; back: string }[];
  followUp: string; disclaimer: string; method: "rules" | "ai";
  checklist: { label: string; ok: boolean }[]; sources: number;
};

const spring = { type: "spring", stiffness: 380, damping: 34 } as const;
const band = (s: number): { label: string; color: string; pal: PalState } =>
  s >= 80 ? { label: "You could teach this", color: "var(--mint)", pal: "celebrate" }
  : s >= 55 ? { label: "Nearly there", color: "var(--lav)", pal: "thinking" }
  : { label: "Let's fill the gaps", color: "var(--orange)", pal: "worried" };

/**
 * Teach Pal: explain a topic in your own words; Pal marks it like a teacher would, shows what you nailed,
 * what's missing and what's wrong, and turns the gaps into flashcards you choose to keep.
 */
export function TeachPal() {
  const subs = useApi<Subjects>("/api/subjects");
  const [subjectId, setSubjectId] = useState("");
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fb, setFb] = useState<Feedback | null>(null);
  const [prev, setPrev] = useState<number | null>(null);
  const [keep, setKeep] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState(false);

  const subject = subs.data?.subjects.find((s) => s.id === subjectId);
  const topicRow = subject?.topics.find((t) => t.title.toLowerCase() === topic.trim().toLowerCase());
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  const submit = async (mode: "rules" | "ai" = "rules") => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<Feedback>("/api/teach", { body: { topic, explanation: text, subject_id: subjectId || null, subject: subject?.name, mode } });
      setPrev(fb ? fb.score : null);
      setFb(r);
      setKeep(new Set(r.cards.map((_, i) => i)));
      setSaved(false);
      requestAnimationFrame(() => document.getElementById("tp-result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveCards = async () => {
    if (!fb) return;
    const cards = fb.cards.filter((_, i) => keep.has(i)).map((c) => ({ ...c, subject_id: subjectId || null, source: "ai" as const }));
    if (!cards.length) return;
    try {
      await api("/api/flashcards", { body: { cards } });
      setSaved(true);
      toast.success(`${cards.length} card${cards.length === 1 ? "" : "s"} added to your deck`);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const markTopic = async (status: Topic["status"]) => {
    if (!topicRow) return;
    try {
      await api(`/api/topics/${topicRow.id}`, { method: "PATCH", body: { status } });
      toast.success(`${topicRow.title} marked ${status === "covered" ? "Solid" : "Shaky"}`);
      subs.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const b = fb ? band(fb.score) : null;

  return (
    <div className="tp">
      <section className="gp-tile tp-form">
        <div className="tp-intro">
          <Pal state={busy ? "thinking" : "welcome"} size={64} />
          <div>
            <h2 className="gp-title">Teach it to Pal</h2>
            <p className="gp-dim">If you can explain it simply, you know it. Write it like you&apos;re teaching a friend. Pal first checks it against your own notes and flashcards with plain rules (no AI), shows the gaps, and turns them into flashcards. Want more? Ask the AI for a second opinion afterwards.</p>
          </div>
        </div>

        <div className="tp-row">
          <div className="gp-label" style={{ flex: "1 1 200px" }}>
            Subject
            <Select label="Subject" value={subjectId} onChange={(v) => { setSubjectId(v); setTopic(""); }}
              options={[{ value: "", label: "Choose a subject" }, ...(subs.data?.subjects ?? []).map((s) => ({ value: s.id, label: s.name }))]} />
          </div>
          <label className="gp-label" style={{ flex: "2 1 260px" }}>
            Topic
            <input className="gp-input" value={topic} maxLength={120} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Photosynthesis" />
          </label>
        </div>
        {subject && subject.topics.length > 0 && (
          <div className="tp-chips" aria-label="Your topics">
            {subject.topics.slice(0, 10).map((t) => (
              <button key={t.id} type="button" className="tp-chip" aria-pressed={topicRow?.id === t.id} onClick={() => setTopic(t.title)}>
                <i data-s={t.status} />{t.title}
              </button>
            ))}
          </div>
        )}

        <label className="gp-label">
          Your explanation
          <textarea className="gp-input tp-text" value={text} maxLength={3000} onChange={(e) => setText(e.target.value)}
            placeholder="Start with what it is, then how it works, then an example. No notes. That's the point. Or tap Say it out loud." />
        </label>
        <MicButton label="Say it out loud" onText={(t) => setText((x) => `${x.trimEnd()} ${t}`.trim())} />
        <div className="tp-foot">
          <span className="gp-note">{words} words{words > 0 && words < 40 ? " · aim for 40+" : ""}</span>
          {busy ? (
            <Pending label="Pal is reading…" />
          ) : (
            <button type="button" className="gp-btn gp-primary" disabled={topic.trim().length < 2 || text.trim().length < 40} onClick={() => submit("rules")}>
              {fb ? "Mark it again" : "Teach Pal"}
            </button>
          )}
        </div>
        <ErrorNote>{err}</ErrorNote>
      </section>

      <AnimatePresence mode="wait">
        {fb && b && (
          <motion.section key={fb.score + fb.verdict} id="tp-result" className="gp-tile tp-result"
            initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={spring}>
            <div className="tp-score">
              <Ring percent={fb.score} size={112} stroke={10} color={b.color}>
                <span><b className="tp-num">{fb.score}</b><small className="gp-dim">/100</small></span>
              </Ring>
              <div className="tp-score-text">
                <span className="tp-band" style={{ color: b.color }}>{b.label}</span>
                <p><MathText>{fb.verdict}</MathText></p>
                {prev !== null && <span className={fb.score >= prev ? "tp-up" : "tp-down"}>{fb.score >= prev ? "▲" : "▼"} {Math.abs(fb.score - prev)} since your last try</span>}
              </div>
              <Pal state={b.pal} size={56} />
            </div>

            {fb.checklist.length > 0 && (
              <ul className="tp-check" aria-label="A good explanation">
                {fb.checklist.map((c) => (
                  <li key={c.label} data-ok={c.ok || undefined} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <StatusMark status={c.ok ? "done" : "pending"} size={16} />
                    {c.label}
                  </li>
                ))}
              </ul>
            )}

            <div className="tp-cols">
              {fb.gotRight.length > 0 && <List title="You nailed" tone="ok" items={fb.gotRight} />}
              {fb.missing.length > 0 && <List title="You missed" tone="miss" items={fb.missing} />}
            </div>

            {fb.wrong.length > 0 && (
              <div className="tp-block">
                <h3>Not quite right</h3>
                <ul className="tp-wrong">
                  {fb.wrong.map((w, i) => (
                    <li key={i}><s>{w.said}</s><span>{w.fix}</span></li>
                  ))}
                </ul>
              </div>
            )}

            {fb.cards.length > 0 && (
              <div className="tp-block">
                <h3>Flashcards for your gaps</h3>
                <p className="gp-note">Untick any you don&apos;t want. Kept cards come back in Flashcards right before you&apos;d forget them.</p>
                <ul className="tp-cards">
                  {fb.cards.map((c, i) => (
                    <li key={i} style={{ padding: "8px 12px", borderRadius: 12, background: "var(--raised)" }}>
                      <SpringCheck
                        className="w-full"
                        checked={keep.has(i)}
                        disabled={saved}
                        strike="none"
                        doneOpacity={1}
                        ariaLabel={`Keep flashcard: ${c.front}`}
                        onChange={(checked) => setKeep((k) => { const n = new Set(k); if (checked) n.add(i); else n.delete(i); return n; })}
                        label={<span style={{ display: "flex", flexDirection: "column", gap: 4 }}><b><MathText>{c.front}</MathText></b><small className="gp-dim"><MathText>{c.back}</MathText></small></span>}
                      />
                    </li>
                  ))}
                </ul>
                <button type="button" className="gp-btn gp-primary" disabled={saved || keep.size === 0} onClick={saveCards}>
                  {saved ? "Added to your deck" : `Keep ${keep.size} card${keep.size === 1 ? "" : "s"}`}
                </button>
              </div>
            )}

            <div className="tp-block tp-next">
              <h3>Go one step further</h3>
              <p><MathText>{fb.followUp}</MathText></p>
              <div className="tp-actions">
                <button type="button" className="gp-btn" onClick={() => { setText((t) => `${t.trimEnd()}\n\n`); document.querySelector<HTMLTextAreaElement>(".tp-text")?.focus(); }}>Add to my explanation</button>
                {topicRow && (
                  <button type="button" className="gp-btn" onClick={() => markTopic(fb.score >= 80 ? "covered" : "in_progress")}>
                    Mark &ldquo;{topicRow.title}&rdquo; {fb.score >= 80 ? "Solid" : "Shaky"}
                  </button>
                )}
              </div>
            </div>
            <div className="tp-method">
              <p className="gp-note">{fb.disclaimer}</p>
              {fb.method === "rules" && (
                <button type="button" className="gp-btn" disabled={busy} onClick={() => submit("ai")}>{busy ? "Asking…" : "Second opinion from AI"}</button>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function List({ title, items, tone }: { title: string; items: string[]; tone: "ok" | "miss" }) {
  return (
    <div className="tp-block">
      <h3>{title}</h3>
      <ul className={`tp-list tp-${tone}`}>
        {items.map((t, i) => (
          <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.06 * i }}><MathText>{t}</MathText></motion.li>
        ))}
      </ul>
    </div>
  );
}
