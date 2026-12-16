"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { batchBySize, checkSize, shrinkImage } from "@/lib/shrink";
import { MathText } from "./math-text";
import { Select } from "./select";
import { ErrorNote, Pending, Segmented } from "./ui";

type Subject = { id: string; name: string; topics?: { title: string }[] };
type Note = { id: string; title: string; subject_id: string | null; topic: string | null };
type Wrong = { question: string; options: string[]; answer: number; explanation: string; topic: string | null; subject: { id: string; name: string } | null };
type Paper = { subject_id: string | null; paper: string; mistakes: { topic: string; note: string; marks: number }[] };
type Draft = { front: string; back: string; subject_id: string | null; note_id?: string | null; topic: string | null; source: "ai" | "manual"; keep: boolean };
type SourceMode = "topic" | "photo" | "note" | "mistakes" | "manual";
type Scan = { title: string; subject_id: string | null; topic?: string | null; content: string; key_points?: string[]; key_terms?: { term: string; meaning: string }[]; cards?: { front: string; back: string }[]; self_check?: string[]; unclear?: string[]; disclaimer: string };

function parseLines(raw: string): { front: string; back: string }[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.match(/^(.{1,300}?)\s*(?::|—|–| - )\s*(.{1,600})$/))
    .filter((m): m is RegExpMatchArray => Boolean(m))
    .map((m) => ({ front: m[1].trim(), back: m[2].trim() }));
}

export function FlashcardMaker({ subjects, onSaved, onClose }: { subjects: Subject[]; onSaved: () => void; onClose: () => void }) {
  const [src, setSrc] = useState<SourceMode>("topic");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [topic, setTopic] = useState("");
  const [noteId, setNoteId] = useState("");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<{ cards: Draft[]; disclaimer: string } | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  const photo = useRef<HTMLInputElement>(null);

  const notes = useApi<{ notes: Note[] }>(src === "note" ? "/api/notes" : null);
  const wrong = useApi<{ wrong: Wrong[] }>(src === "mistakes" ? "/api/quiz/wrong" : null);
  const papers = useApi<{ papers: Paper[] }>(src === "mistakes" ? "/api/papers" : null);

  const topicSuggestions = subjects.find((s) => s.id === subjectId)?.topics ?? [];

  const fromTopic = async () => {
    if (!subjectId || !topic.trim()) return setErr("Pick a subject and enter a topic.");
    setBusy("gen");
    setErr(null);
    try {
      const r = await api<{ cards: Omit<Draft, "keep">[]; disclaimer: string }>("/api/flashcards/generate", {
        body: { subject_id: subjectId, topic: topic.trim(), count: 8 },
      });
      setDrafts({ cards: r.cards.map((c) => ({ ...c, keep: true })), disclaimer: r.disclaimer });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const fromNote = async () => {
    if (!noteId) return setErr("Choose one of your notes.");
    const picked = notes.data?.notes.find((n) => n.id === noteId);
    const sid = subjectId || picked?.subject_id || "";
    const top = topic.trim() || picked?.topic || picked?.title || "";
    if (!sid || !top) return setErr("Pick a subject and topic for these cards.");
    setBusy("gen");
    setErr(null);
    try {
      const r = await api<{ cards: Omit<Draft, "keep">[]; disclaimer: string }>(`/api/notes/${noteId}/flashcards`, {
        body: { count: 8, subject_id: sid, topic: top.slice(0, 80) },
      });
      setDrafts({ cards: r.cards.map((c) => ({ ...c, keep: true })), disclaimer: r.disclaimer });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const readPhoto = async (files: File[]) => {
    if (!files.length) return;
    setBusy("scan");
    setErr(null);
    setScan(null);
    try {
      const small = await Promise.all(files.slice(0, 6).map(shrinkImage));
      small.forEach((f) => checkSize(f, "That photo"));
      if (batchBySize(small, 6).length > 1) throw new Error("Those photos are too big to send together. Try fewer pages at a time.");
      const fd = new FormData();
      small.forEach((f) => fd.append("file", f));
      const r = await api<Scan>("/api/notes/scan", { method: "POST", body: fd });
      setScan(r);
      if (r.subject_id) setSubjectId(r.subject_id);
      setTopic(r.topic || r.title);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
      if (photo.current) photo.current.value = "";
    }
  };

  const fromPhoto = async () => {
    if (!scan) return;
    if (!subjectId || !topic.trim()) return setErr("Pick the subject and topic this page is about.");
    setBusy("gen");
    setErr(null);
    try {
      const summary = scan.key_points?.length ? { key_points: scan.key_points, key_terms: scan.key_terms ?? [], cards: scan.cards ?? [], self_check: scan.self_check ?? [] } : undefined;
      const { note } = await api<{ note: { id: string } }>("/api/notes", { body: { title: scan.title, content: scan.content, subject_id: subjectId, topic: topic.trim().slice(0, 80), summary } });
      const r = await api<{ cards: Omit<Draft, "keep">[]; disclaimer: string }>(`/api/notes/${note.id}/flashcards`, { body: { count: 8, subject_id: subjectId, topic: topic.trim().slice(0, 80) } });
      toast.success(`Note saved to ${subjects.find((s) => s.id === subjectId)?.name ?? "your subject"}.`);
      setScan(null);
      setDrafts({ cards: r.cards.map((c) => ({ ...c, keep: true })), disclaimer: r.disclaimer });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const fromMistakes = () => {
    setErr(null);
    const out: Draft[] = [];
    for (const w of wrong.data?.wrong ?? []) {
      if (subjectId && w.subject?.id && w.subject.id !== subjectId) continue;
      out.push({
        front: w.question.slice(0, 300),
        back: `${w.options[w.answer]}${w.explanation ? ` — ${w.explanation}` : ""}`.slice(0, 600),
        subject_id: w.subject?.id ?? (subjectId || null),
        topic: w.topic || topic.trim() || "Mistakes",
        source: "manual",
        keep: true,
      });
    }
    for (const p of papers.data?.papers ?? []) {
      if (subjectId && p.subject_id && p.subject_id !== subjectId) continue;
      for (const m of p.mistakes ?? []) {
        out.push({
          front: `${m.topic} (${p.paper}): what to remember?`.slice(0, 300),
          back: m.note.slice(0, 600),
          subject_id: p.subject_id ?? (subjectId || null),
          topic: m.topic.slice(0, 80),
          source: "manual",
          keep: true,
        });
      }
    }
    if (!out.length) return setErr("No quiz wrong answers or past-paper mistakes found for that subject yet.");
    setDrafts({ cards: out.slice(0, 15), disclaimer: "Built from your own missed questions and past-paper mistakes. Rules only, no AI." });
  };

  const saveManual = async () => {
    setErr(null);
    const parsed = parseLines(paste);
    const cards = parsed.length
      ? parsed.map((c) => ({ ...c, subject_id: subjectId || null, topic: topic.trim() || null, source: "manual" as const }))
      : front.trim() && back.trim()
        ? [{ front: front.trim(), back: back.trim(), subject_id: subjectId || null, topic: topic.trim() || null, source: "manual" as const }]
        : [];
    if (!cards.length) return setErr("Enter a front & back, or paste 'term: meaning' lines.");
    setBusy("save");
    try {
      await api("/api/flashcards", { body: { cards } });
      toast.success(`Added ${cards.length} flashcard${cards.length === 1 ? "" : "s"} (no AI).`);
      setFront("");
      setBack("");
      setPaste("");
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const saveDrafts = async () => {
    if (!drafts) return;
    const kept = drafts.cards.filter((c) => c.keep).map(({ front: f, back: b, subject_id, note_id, topic: t, source }) => ({ front: f, back: b, subject_id, note_id: note_id ?? null, topic: t, source }));
    if (!kept.length) return setErr("Tick at least one card to keep.");
    setBusy("save");
    setErr(null);
    try {
      await api("/api/flashcards", { body: { cards: kept } });
      toast.success(`Added ${kept.length} flashcard${kept.length === 1 ? "" : "s"}.`);
      setDrafts(null);
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="t gp-reveal st" style={{ gap: 12 }} aria-label="Make flashcards">
      <div className="fx sp">
        <b>Make flashcards</b>
        <button type="button" className="copy" onClick={onClose}>Close</button>
      </div>
      <Segmented
        label="Source"
        value={src}
        onChange={(v) => (setSrc(v), setDrafts(null), setScan(null), setErr(null))}
        options={[
          { value: "topic", label: "From a topic" },
          { value: "photo", label: "From a photo" },
          { value: "note", label: "From my notes" },
          { value: "mistakes", label: "From mistakes" },
          { value: "manual", label: "Type / paste" },
        ]}
      />

      <div className="fx" style={{ gap: 10, alignItems: "flex-end" }}>
        <div style={{ flex: "1 1 180px" }}>
          <span className="lb">Subject</span>
          <Select
            label="Subject"
            placeholder="All / choose…"
            value={subjectId}
            onChange={setSubjectId}
            options={[{ value: "", label: src === "mistakes" ? "All subjects" : "Choose…" }, ...subjects.map((s) => ({ value: s.id, label: s.name }))]}
          />
        </div>
        {src !== "mistakes" && (
          <label className="st lb" style={{ flex: "1 1 180px", gap: 4 }}>
            Topic
            <input className="in" list="fc-maker-topics" maxLength={80} placeholder="e.g. Energy, Trigonometry" value={topic} onChange={(e) => setTopic(e.target.value)} />
            <datalist id="fc-maker-topics">{topicSuggestions.map((t) => <option key={t.title} value={t.title} />)}</datalist>
          </label>
        )}
      </div>

      {src === "topic" && (
        <div className="fx sp">
          <span className="sm dm">Pal writes 8 exam-level cards for this topic (cached per subject &amp; topic).</span>
          <button type="button" className="btn pri" disabled={busy !== null || !subjectId || !topic.trim()} onClick={() => void fromTopic()}>
            {busy === "gen" ? "Writing…" : "Generate cards"}
          </button>
        </div>
      )}

      {src === "photo" && (
        <div className="st" style={{ gap: 10 }}>
          <input ref={photo} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => void readPhoto([...(e.target.files ?? [])])} />
          {scan ? (
            <>
              <span className="sm">
                Pal thinks this page is <b>{subjects.find((s) => s.id === scan.subject_id)?.name ?? "an unknown subject"}</b>
                {scan.topic ? <> · <b>{scan.topic}</b></> : null}. Right? Change the subject or topic above if not.
              </span>
              {scan.unclear?.length ? <span className="sm dm">Couldn&rsquo;t read: {scan.unclear.join(" · ")}</span> : null}
              <span className="sm dm">{scan.disclaimer}</span>
              <div className="fx" style={{ gap: 8 }}>
                <button type="button" className="btn pri" disabled={busy !== null || !subjectId || !topic.trim()} onClick={() => void fromPhoto()}>
                  {busy === "gen" ? "Saving…" : "Yes, save note & make cards"}
                </button>
                <button type="button" className="btn" disabled={busy !== null} onClick={() => photo.current?.click()}>Retake</button>
              </div>
            </>
          ) : (
            <div className="fx sp">
              <span className="sm dm">Snap a notebook or textbook page. Pal reads it, guesses the subject and topic, and you confirm before anything is saved.</span>
              <button type="button" className="btn pri" disabled={busy !== null} onClick={() => photo.current?.click()}>
                {busy === "scan" ? "Reading…" : "Take or upload photos"}
              </button>
            </div>
          )}
        </div>
      )}

      {src === "note" && (
        <div className="st" style={{ gap: 10 }}>
          <Select
            label="Note"
            placeholder={notes.loading ? "Loading notes…" : "Choose one of your notes"}
            value={noteId}
            onChange={(id) => {
              setNoteId(id);
              const n = notes.data?.notes.find((x) => x.id === id);
              if (n?.subject_id) setSubjectId(n.subject_id);
              if (n?.topic) setTopic(n.topic);
            }}
            options={(notes.data?.notes ?? []).map((n) => ({ value: n.id, label: n.title }))}
          />
          <div className="fx sp">
            <span className="sm dm">Reuses bundled summary cards or &ldquo;term: meaning&rdquo; lines with 0 extra AI calls.</span>
            <button type="button" className="btn pri" disabled={busy !== null || !noteId} onClick={() => void fromNote()}>
              {busy === "gen" ? "Reading…" : "Make from note"}
            </button>
          </div>
        </div>
      )}

      {src === "mistakes" && (
        <div className="fx sp">
          <span className="sm dm">Turns your missed quiz questions and past-paper mistakes into cards (rules only, no AI).</span>
          <button type="button" className="btn pri" disabled={wrong.loading || papers.loading} onClick={fromMistakes}>
            Pull my mistakes
          </button>
        </div>
      )}

      {src === "manual" && (
        <div className="st" style={{ gap: 10 }}>
          <div className="fx" style={{ gap: 10 }}>
            <input className="in" style={{ flex: "1 1 200px" }} maxLength={300} placeholder="Front (question or term)" value={front} onChange={(e) => setFront(e.target.value)} />
            <input className="in" style={{ flex: "1 1 200px" }} maxLength={600} placeholder="Back (answer)" value={back} onChange={(e) => setBack(e.target.value)} />
          </div>
          <textarea className="in" rows={3} style={{ padding: "10px 14px" }} placeholder={"Or paste multiple lines:\nOhm's law: $V = IR$\nWave speed: $v = f\\lambda$"} value={paste} onChange={(e) => setPaste(e.target.value)} />
          <div className="fx sp">
            <span className="sm dm">No AI used — saved straight to your deck.</span>
            <button type="button" className="btn pri" disabled={busy !== null || (!paste.trim() && (!front.trim() || !back.trim()))} onClick={() => void saveManual()}>
              {busy === "save" ? "Saving…" : "Save cards"}
            </button>
          </div>
        </div>
      )}

      <ErrorNote>{err}</ErrorNote>
      {(busy === "gen" || busy === "scan") && <Pending label={busy === "scan" ? "Reading your page…" : "Building flashcards…"} lines={3} />}

      {drafts && (
        <div className="st" style={{ gap: 10 }}>
          <span className="lb">Check these cards, then keep the ones you want</span>
          <div className="gp-list">
            {drafts.cards.map((c, i) => (
              <label key={i} style={{ cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={c.keep}
                  onChange={() => setDrafts({ ...drafts, cards: drafts.cards.map((d, j) => (j === i ? { ...d, keep: !d.keep } : d)) })}
                  style={{ width: 20, height: 20, accentColor: "var(--mint)" }}
                />
                <span style={{ flex: 1 }}>
                  <b><MathText>{c.front}</MathText></b>
                  <span className="gp-dim" style={{ display: "block" }}><MathText>{c.back}</MathText></span>
                </span>
              </label>
            ))}
          </div>
          <span className="sm dm">{drafts.disclaimer}</span>
          <button type="button" className="btn pri" style={{ alignSelf: "flex-start" }} disabled={busy !== null} onClick={() => void saveDrafts()}>
            {busy === "save" ? "Saving…" : `Add ${drafts.cards.filter((c) => c.keep).length} to my flashcards`}
          </button>
        </div>
      )}
    </section>
  );
}
