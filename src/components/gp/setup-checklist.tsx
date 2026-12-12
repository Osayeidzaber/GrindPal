"use client";
import { Pal } from "./pal";
import Link from "next/link";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";

type Step = { key: string; title: string; href: string; done: boolean; skipped: boolean };
type Progress = { steps: Step[]; finished: number; total: number; next: Step | null; dismissed: boolean };

/**
 * Finish setting up, a step at a time (onboarding stays under a minute; the rest lives here).
 * Steps tick themselves from real data (a syllabus saved, a focus session done…). Hides when finished or dismissed.
 */
export function SetupChecklist() {
  const { data, setData } = useApi<Progress>("/api/setup/progress");
  if (!data || data.dismissed || data.finished >= data.total) return null;
  // Optimistic: the card reacts on tap; the server catches up (and is put back if the save fails).
  const patch = async (body: { dismissed?: boolean; skip?: string }) => {
    const before = data;
    setData({ ...data, dismissed: body.dismissed ?? data.dismissed, steps: data.steps.map((s) => (s.key === body.skip ? { ...s, skipped: true } : s)) });
    try {
      setData(await api<Progress>("/api/setup/progress", { method: "PATCH", body }));
    } catch (e) {
      setData(before);
      toast.error((e as Error).message || "Couldn't save that. Try again.");
    }
  };
  const open = data.steps.filter((s) => !s.done);
  return (
    <section className="t sc" aria-label="Finish setting up">
      <div className="fx sp">
        <div className="fx" style={{ gap: 12, flexWrap: "nowrap" }}>
        <span aria-hidden><Pal state={data.finished / data.total > 0.6 ? "proud" : "welcome"} size={44} /></span>
        <div className="st" style={{ gap: 2 }}>
          <h2 style={{ fontSize: 18 }}>Finish setting up</h2>
          <span className="sm dm">{data.finished} of {data.total} done. Each one makes Pal&apos;s plan more accurate.</span>
        </div>
        </div>
        <button type="button" className="btn" onClick={() => void patch({ dismissed: true })}>Hide</button>
      </div>
      <div className="sc-bar" aria-hidden><i style={{ width: `${(100 * data.finished) / data.total}%` }} /></div>
      <ul className="sc-list">
        {open.map((s) => (
          <li key={s.key} data-skipped={s.skipped || undefined}>
            <Link href={s.href} className={data.next?.key === s.key ? "btn pri" : "btn"}>{s.title}</Link>
            {!s.skipped && <button type="button" className="sc-skip sm dm" onClick={() => void patch({ skip: s.key })}>Later</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
