"use client";
import { usePathname } from "next/navigation";
import { BrandLogo } from "./brand";
import { Pal } from "./pal";

// Canvas sign-in boards: one big Pal and one line per page, the same three steps underneath.
const COPY: Record<string, { pal: "welcome" | "done" | "thinking" | "focus"; title: string; sub: string }> = {
  "/login": { pal: "welcome", title: "Tonight's plan is waiting.", sub: "Pick up where you left off." },
  "/signup": { pal: "done", title: "Your school diary in. Tonight's plan out.", sub: "One photo of your diary becomes a plan for tonight." },
  "/forgot": { pal: "thinking", title: "Happens to everyone.", sub: "We'll get you back to your plan in a minute." },
  "/reset-password": { pal: "focus", title: "Almost back in.", sub: "Pick something you'll remember, not your school password." },
  "/setup": { pal: "welcome", title: "Let's set up your week.", sub: "One photo of your timetable, and every due date lands on the right lesson." },
};

export function AuthSide() {
  const path = usePathname();
  const c = COPY[path] ?? COPY["/login"];
  return (
    <aside className="au-side">
      <BrandLogo href="/" />
      <div className="st au-hero" key={path}>
        <Pal state={c.pal} size={200} />
        <h2>{c.title}</h2>
        <p>{c.sub}</p>
      </div>
      <div className="g a au-steps">
        {(path === "/signup" ? [["1 · Snap", "your diary page"], ["2 · Check", "what Pal read"], ["3 · Work", "the plan, 10 min first"]] : [["Snap", "your diary"], ["Check", "what Pal read"], ["Work", "tonight's plan"]]).map(([b, s]) => (
          <div key={b} className="c4 row"><b>{b}</b><span className="sm">{s}</span></div>
        ))}
      </div>
    </aside>
  );
}
