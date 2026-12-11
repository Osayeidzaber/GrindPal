"use client";
import { useState } from "react";
import { Select } from "./select";

export type Klass = { subject: string; day: number | string; start: string; end?: string | null; room?: string | null };
type Row = { key: number; subject: string; day: string; start: string; end: string; room: string };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_OPTS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: String(d), label: DAYS[d] }));
const dayNum = (d: number | string) => (typeof d === "number" ? d : Math.max(0, DAYS.findIndex((x) => x.toLowerCase() === String(d).trim().slice(0, 3).toLowerCase())));
const hhmm = (t?: string | null) => (t ? t.slice(0, 5).padStart(5, "0") : "");

/** Check and fix a timetable before saving: every class editable, add or remove rows. Used after a scan and for a saved timetable. */
export function TimetableEditor({ initial, saving, onSave, onRescan, title }: { initial: Klass[]; saving: boolean; onSave: (classes: Klass[]) => void; onRescan?: () => void; title: string }) {
  const [rows, setRows] = useState<Row[]>(() =>
    initial
      .map((c, i) => ({ key: i, subject: c.subject, day: String(dayNum(c.day)), start: hhmm(c.start), end: hhmm(c.end), room: c.room ?? "" }))
      .sort((a, b) => ((+a.day || 7) - (+b.day || 7)) || a.start.localeCompare(b.start)),
  );
  const [next, setNext] = useState(initial.length);
  const set = (key: number, patch: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const subjects = [...new Set(rows.map((r) => r.subject.trim()).filter(Boolean))];
  const bad = rows.filter((r) => !r.subject.trim() || !r.start);
  const save = () =>
    onSave(rows.map((r) => ({ subject: r.subject.trim(), day: Number(r.day), start: r.start, end: r.end || null, room: r.room.trim() || null })));

  return (
    <section className="t" style={{ gap: 12, padding: 22 }} aria-label={title}>
      <div className="fx sp">
        <h2 style={{ fontSize: 22 }}>{title}</h2>
        <span className="tag">{rows.length} classes · {subjects.length} subjects</span>
      </div>
      <p className="gp-dim">Check every class. Fix a subject, day or time, remove a wrong row, or add one that&apos;s missing. Nothing is saved until you press Save.</p>
      <datalist id="tt-subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
      <div className="st" style={{ gap: 6 }}>
        {rows.map((r) => (
          <div key={r.key} className="row" style={{ flexWrap: "wrap", gap: 8, padding: 8 }}>
            <input className="in" list="tt-subjects" aria-label="Subject" placeholder="Subject" maxLength={60} style={{ flex: "2 1 140px", minHeight: 40 }} value={r.subject} onChange={(e) => set(r.key, { subject: e.target.value })} />
            <div style={{ flex: "0 1 100px" }}><Select label="Day" value={r.day} onChange={(day) => set(r.key, { day })} options={DAY_OPTS} /></div>
            <input className="in" type="time" aria-label="Starts" style={{ flex: "0 1 110px", minHeight: 40, width: "auto" }} value={r.start} onChange={(e) => set(r.key, { start: e.target.value })} />
            <input className="in" type="time" aria-label="Ends" style={{ flex: "0 1 110px", minHeight: 40, width: "auto" }} value={r.end} onChange={(e) => set(r.key, { end: e.target.value })} />
            <input className="in" aria-label="Room" placeholder="Room" maxLength={40} style={{ flex: "1 1 80px", minHeight: 40 }} value={r.room} onChange={(e) => set(r.key, { room: e.target.value })} />
            <button type="button" className="copy" aria-label={`Remove ${r.subject || "class"} on ${DAYS[+r.day]}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Remove</button>
          </div>
        ))}
      </div>
      <button type="button" className="btn" style={{ alignSelf: "flex-start" }} onClick={() => (setRows([...rows, { key: next, subject: "", day: "1", start: "", end: "", room: "" }]), setNext(next + 1))}>Add a class</button>
      {bad.length > 0 && <span className="sm" style={{ color: "var(--orange)" }}>{bad.length} row{bad.length > 1 ? "s need" : " needs"} a subject and a start time.</span>}
      <div className="fx" style={{ gap: 10 }}>
        {onRescan && <button type="button" className="gp-btn" onClick={onRescan}>Scan a new photo</button>}
        <button type="button" className="gp-btn gp-primary" disabled={saving || bad.length > 0 || !rows.length} onClick={save}>{saving ? "Saving…" : "Save timetable"}</button>
      </div>
    </section>
  );
}
