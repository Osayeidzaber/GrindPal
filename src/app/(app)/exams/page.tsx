"use client";
import { useApi } from "@/lib/client";
import { ExamsSection } from "@/components/gp/exams";

/** Exams: its own page (it used to be a section at the bottom of Planner, so "Exams" and "Planner" opened the same screen). */
export default function ExamsPage() {
  const subs = useApi<{ subjects: { id: string; name: string; color: string }[] }>("/api/subjects");
  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Exams</span></h1>
          <span className="dm">Add a test and Pal builds a revision plan for it from your weakest topics.</span>
        </div>
      </div>
      <section className="t">
        <ExamsSection subjects={subs.data?.subjects ?? []} />
      </section>
    </div>
  );
}
