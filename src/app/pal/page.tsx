import { notFound } from "next/navigation";
import { Pal, PAL_STATES } from "@/components/gp/pal";
import { BrandLogo } from "@/components/gp/brand";

// Every Pal state on one page, for picking the right one while building screens. Dev only.
export default function PalStates() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="gp" style={{ minHeight: "100dvh", padding: "24px max(16px, calc((100% - 1240px) / 2)) 48px", display: "flex", flexDirection: "column", gap: 24 }}>
      <BrandLogo href="/" />
      <div className="st" style={{ gap: 8 }}>
        <h1 style={{ fontSize: 34 }}>Pal&apos;s moods</h1>
        <p className="dm" style={{ maxWidth: "52ch" }}>Every mood Pal can show, so each screen picks the right one. Moods follow the student: focus while working, done after a tick, sleepy on an empty list.</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 16 }}>
        {PAL_STATES.map((s) => (
          <figure key={s} className="gp-tile" style={{ display: "grid", placeItems: "center", gap: 12, margin: 0, padding: 24 }}>
            <Pal state={s} size={120} />
            <figcaption style={{ fontWeight: 600, textTransform: "capitalize" }}>{s}</figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}
