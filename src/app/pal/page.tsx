import "../(app)/app.css";
import { notFound } from "next/navigation";
import { Pal, PAL_STATES } from "@/components/gp/pal";

// Every Pal state on one page, for picking the right one while building screens. Dev only.
export default function PalStates() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="gp" style={{ minHeight: "100vh", padding: 40 }}>
      <h1 className="gp-big" style={{ fontSize: 40, marginBottom: 24 }}>Pal states</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 16 }}>
        {PAL_STATES.map((s) => (
          <figure key={s} className="gp-tile" style={{ display: "grid", placeItems: "center", gap: 12, margin: 0, padding: 24 }}>
            <Pal state={s} size={120} />
            <figcaption style={{ fontFamily: "monospace" }}>{s}</figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}
