"use client";
import { MathText } from "@/components/gp/math-text";
import { Empty } from "./empty";
import { useConfirm } from "@/components/gp/confirm";
import { useRef, useState } from "react";
import { SelectBar } from "./select-bar";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { ErrorNote, Rows, Pending } from "./ui";
import { Select } from "./select";
import { MicButton } from "./mic";
import { ReadAloud } from "./read-aloud";

type Note = { id: string; title: string; content: string; summary: Summary | null; subject_id: string | null; topic: string | null; updated_at: string };
type Subjects = { subjects: { id: string; name: string; color: string; topics: { title: string }[] }[] };
type Summary = { key_points: string[]; key_terms: { term: string; meaning: string }[]; cards?: { front: string; back: string }[]; self_check?: string[] };
type Draft = { front: string; back: string; note_id: string; subject_id: string | null; topic: string | null; source: "ai" | "manual"; keep: boolean };

/** Study → Notes: write notes, then AI summary and AI flashcards (both cached; drafts are checked before saving). */
export function Notes() {
  const [confirm, confirmUi] = useConfirm();
  const { data, error, loading, reload } = useApi<{ notes: Note[] }>("/api/notes");
  const [openId, setOpenId] = useState<string | null>(null);
  const subs = useApi<Subjects>("/api/subjects");
  const [form, setForm] = useState({ title: "", content: "" });
  const field = useRef<HTMLTextAreaElement>(null);
  const [about, setAbout] = useState({ subject_id: "", topic: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ s: Summary; disclaimer: string } | null>(null);
  const [drafts, setDrafts] = useState<{ cards: Draft[]; disclaimer: string } | null>(null);

  const note = data?.notes.find((n) => n.id === openId) ?? null;
  const open = (n: Note | null) => {
    setOpenId(n?.id ?? null);
    setForm({ title: n?.title ?? "", content: n?.content ?? "" });
    setAbout({ subject_id: n?.subject_id ?? "", topic: n?.topic ?? "" });
    setSummary(n?.summary ? { s: n.summary, disclaimer: "AI wrote this summary. AI can make mistakes, so check it against your notes." } : null);
    setDrafts(null);
    setErr(null);
  };
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const save = () =>
    run("save", async () => {
      if (note) await api(`/api/notes/${note.id}`, { method: "PATCH", body: form });
      else setOpenId((await api<{ note: Note }>("/api/notes", { body: form })).note.id);
      toast.success("Note saved");
      reload();
    });
  const remove = async () =>
    note &&
    (await confirm({ title: `Delete "${note.title}"?`, detail: "The note and its summary are gone for good. Flashcards you already saved stay.", action: "Delete note" })) &&
    run("delete", async () => {
      await api(`/api/notes/${note.id}`, { method: "DELETE" });
      open(null);
      reload();
    });
  const summarise = () =>
    note &&
    run("sum", async () => {
      const r = await api<{ summary: Summary; disclaimer: string }>(`/api/notes/${note.id}/summarise`, { body: {} });
      setSummary({ s: r.summary, disclaimer: r.disclaimer });
    });
  const makeCards = () =>
    note &&
    run("cards", async () => {
      if (!about.subject_id || !about.topic.trim()) throw new Error("Pick the subject and topic these cards are about.");
      const r = await api<{ cards: Omit<Draft, "keep">[]; disclaimer: string }>(`/api/notes/${note.id}/flashcards`, { body: { count: 8, subject_id: about.subject_id, topic: about.topic.trim() } });
      reload();
      setDrafts({ cards: r.cards.map((c) => ({ ...c, keep: true })), disclaimer: r.disclaimer });
    });
  const saveCards = () =>
    drafts &&
    run("savecards", async () => {
      const cards = drafts.cards.filter((c) => c.keep).map(({ front, back, note_id, subject_id, topic, source }) => ({ front, back, note_id, subject_id, topic, source }));
      if (!cards.length) throw new Error("Tick at least one card to keep.");
      await api("/api/flashcards", { body: { cards } });
      toast.success(`${cards.length} flashcard${cards.length > 1 ? "s" : ""} added`);
      setDrafts(null);
    });

  const dirty = form.title !== (note?.title ?? "") || form.content !== (note?.content ?? "");
  return (
    <div className="gp-grid">
      <section className="gp-stack" style={{ gridColumn: "span 4" }} aria-label="Your notes">
        <button type="button" className="gp-btn" onClick={() => open(null)}>New note</button>
        <ErrorNote>{error}</ErrorNote>
        {loading ? (
          <Rows n={3} />
        ) : !data?.notes.length ? (
          <Empty mood="thinking" small text="No notes yet. Write one, or save a recall note from Tonight." />
        ) : (
          <div className="gp-list">
            {data.notes.map((n) => (
              <button key={n.id} type="button" className="gp-li" aria-current={n.id === openId ? "true" : undefined} onClick={() => open(n)} style={{ fontWeight: n.id === openId ? 650 : 400 }}>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.title}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="gp-tile gp-stack" style={{ gridColumn: "span 8" }}>
        <form className="gp-stack" onSubmit={(e) => (e.preventDefault(), save())}>
          <label className="gp-label">
            Title
            <input className="gp-input" required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Photosynthesis" />
          </label>
          <label className="gp-label">
            <span className="fx sp" style={{ alignItems: "center" }}>
              Notes
              <MicButton label="Speak notes" onText={(t) => setForm((f) => ({ ...f, content: f.content ? `${f.content.replace(/\s+$/, "")}\n${t}` : t }))} />
            </span>
            <SelectBar field={field} value={form.content} onChange={(content) => setForm({ ...form, content })} subjectId={about.subject_id || null} />
            <textarea ref={field} className="gp-input" rows={10} maxLength={20000} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} style={{ minHeight: 200, paddingBlock: 12, resize: "vertical" }} />
          </label>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button className="gp-btn gp-primary" disabled={!dirty || busy !== null}>{busy === "save" ? "Saving…" : "Save note"}</button>
            {note && (
              <>
                <button type="button" className="gp-btn" disabled={busy !== null || dirty} onClick={summarise}>Summarise</button>
                <button type="button" className="gp-btn" disabled={busy !== null || dirty || !about.subject_id || !about.topic.trim()} onClick={makeCards}>Make flashcards</button>
                <button type="button" className="gp-btn" disabled={busy !== null} onClick={remove}>Delete</button>
              </>
            )}
          </div>
          {note && dirty && <span className="gp-sub">Save first, then Pal can summarise or make cards from it.</span>}
          {note && !dirty && (
            <div className="row" style={{ flexWrap: "wrap", alignItems: "flex-end", gap: 12, padding: 12 }}>
              <span className="lb" style={{ width: "100%" }}>Flashcards are about…</span>
              <div style={{ flex: "1 1 160px" }}>
                <Select label="Subject" placeholder="Subject" value={about.subject_id} onChange={(subject_id) => setAbout({ ...about, subject_id })} options={(subs.data?.subjects ?? []).map((x) => ({ value: x.id, label: x.name }))} />
              </div>
              <input className="gp-input" list="note-topics" aria-label="Topic" placeholder="Topic, e.g. Photosynthesis" maxLength={80} style={{ flex: "1 1 180px", minHeight: 44 }} value={about.topic} onChange={(e) => setAbout({ ...about, topic: e.target.value })} />
              <datalist id="note-topics">{(subs.data?.subjects.find((x) => x.id === about.subject_id)?.topics ?? []).map((t) => <option key={t.title} value={t.title} />)}</datalist>
              <span className="sm dm" style={{ width: "100%" }}>&ldquo;Term: meaning&rdquo; lines become cards without AI. A short note gets cards on the topic itself.</span>
            </div>
          )}
        </form>
        <ErrorNote>{err}</ErrorNote>
        {(busy === "sum" || busy === "cards") && <Pending label={busy === "sum" ? "Summarising…" : "Making cards…"} />}

        {summary && (
          <div className="gp-stack" aria-label="Summary">
            <div className="fx sp">
              <h3 className="gp-title">Key points</h3>
              <ReadAloud text={summary.s.key_points.join(". ")} label="Read summary" />
            </div>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>{summary.s.key_points.map((k, i) => <li key={i}><MathText>{k}</MathText></li>)}</ul>
            {summary.s.key_terms.length > 0 && (
              <div className="gp-list">
                {summary.s.key_terms.map((t, i) => (
                  <div key={i} style={{ display: "block" }}><b><MathText>{t.term}</MathText></b> <span className="gp-dim">— <MathText>{t.meaning}</MathText></span></div>
                ))}
              </div>
            )}
            {!!summary.s.self_check?.length && (
              <div className="st" style={{ gap: 4 }}>
                <span className="lb">Quick self-check (bundled, no extra AI)</span>
                <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.55 }}>
                  {summary.s.self_check.map((q, i) => <li key={i} className="sm"><MathText>{q}</MathText></li>)}
                </ol>
              </div>
            )}
            {!!summary.s.cards?.length && !drafts && note && (
              <button
                type="button"
                className="btn"
                style={{ alignSelf: "flex-start" }}
                onClick={() =>
                  setDrafts({
                    cards: summary.s.cards!.map((c) => ({ ...c, note_id: note.id, subject_id: about.subject_id || null, topic: about.topic.trim() || null, source: "ai", keep: true })),
                    disclaimer: `Included in your summary (0 extra AI calls). ${summary.disclaimer}`,
                  })
                }
              >
                Review {summary.s.cards.length} bundled flashcards (no extra AI)
              </button>
            )}
            <span className="gp-note">{summary.disclaimer}</span>
          </div>
        )}

        {drafts && (
          <div className="gp-stack" aria-label="Draft flashcards">
            <h3 className="gp-title">Check these cards, then keep the good ones</h3>
            <div className="gp-list">
              {drafts.cards.map((c, i) => (
                <label key={i} style={{ cursor: "pointer" }}>
                  <input type="checkbox" checked={c.keep} onChange={() => setDrafts({ ...drafts, cards: drafts.cards.map((d, j) => (j === i ? { ...d, keep: !d.keep } : d)) })} style={{ width: 20, height: 20, accentColor: "var(--mint)" }} />
                  <span style={{ flex: 1 }}><b><MathText>{c.front}</MathText></b><span className="gp-dim" style={{ display: "block" }}><MathText>{c.back}</MathText></span></span>
                </label>
              ))}
            </div>
            <span className="gp-note">{drafts.disclaimer}</span>
            <button type="button" className="gp-btn gp-primary" disabled={busy !== null} onClick={saveCards}>
              Add {drafts.cards.filter((c) => c.keep).length} to my flashcards
            </button>
          </div>
        )}
      </section>
      {confirmUi}
    </div>
  );
}
