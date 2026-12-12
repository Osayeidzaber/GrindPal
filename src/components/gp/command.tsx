"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Item = { label: string; href: string; group: "Go to" | "Do"; keys: string[]; words?: string };
// "g t" style sequences: press g, then the letter. Shown beside each item so they're learned by seeing them.
const ITEMS: Item[] = [
  { label: "Today", href: "/dashboard", group: "Go to", keys: ["G", "T"], words: "home dashboard" },
  { label: "Tonight's plan", href: "/tonight", group: "Go to", keys: ["G", "N"], words: "plan homework" },
  { label: "Study", href: "/learn", group: "Go to", keys: ["G", "S"], words: "flashcards quiz learn" },
  { label: "Focus timer", href: "/focus", group: "Go to", keys: ["G", "F"], words: "pomodoro" },
  { label: "Diary", href: "/diary", group: "Go to", keys: ["G", "D"], words: "scan photo" },
  { label: "My work", href: "/work", group: "Go to", keys: ["G", "W"], words: "tasks homework" },
  { label: "Planner & calendar", href: "/schedule", group: "Go to", keys: ["G", "C"], words: "timetable schedule exams" },
  { label: "Subjects", href: "/subjects", group: "Go to", keys: ["G", "J"] },
  { label: "Study space", href: "/study", group: "Go to", keys: ["G", "Y"], words: "papers notes topics" },
  { label: "Past papers", href: "/papers", group: "Go to", keys: ["G", "P"] },
  { label: "Progress", href: "/progress", group: "Go to", keys: ["G", "R"], words: "grades stats" },
  { label: "Goals", href: "/goals", group: "Go to", keys: ["G", "O"] },
  { label: "Friends", href: "/friends", group: "Go to", keys: ["G", "L"], words: "leaderboard" },
  { label: "Pal & rewards", href: "/play", group: "Go to", keys: ["G", "A"], words: "shop xp" },
  { label: "Settings", href: "/settings", group: "Go to", keys: ["G", ","], words: "account contrast large text" },
  { label: "Snap today's diary", href: "/diary", group: "Do", keys: [], words: "scan camera" },
  { label: "Add homework", href: "/work#add", group: "Do", keys: [], words: "task new" },
  { label: "Start a focus session", href: "/focus", group: "Do", keys: [], words: "timer" },
  { label: "Start a quiz", href: "/learn#test", group: "Do", keys: [], words: "test" },
  { label: "Write a note", href: "/learn#notes", group: "Do", keys: [] },
  { label: "Add an exam", href: "/exams", group: "Do", keys: [], words: "test date" },
];
const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]");

/** ⌘K / Ctrl K command palette: every page and the common actions, with their keyboard shortcuts. */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const dlg = useRef<HTMLDialogElement>(null);
  const seq = useRef<{ g: boolean; t?: ReturnType<typeof setTimeout> }>({ g: false });
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? ITEMS.filter((i) => `${i.label} ${i.words ?? ""}`.toLowerCase().includes(s)) : ITEMS;
  }, [q]);
  const go = (i: Item | undefined) => {
    if (!i) return;
    setOpen(false);
    router.push(i.href);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQ("");
        setAt(0);
        setOpen((o) => !o);
        return;
      }
      if (open || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toUpperCase();
      if (seq.current.g) {
        seq.current.g = false;
        clearTimeout(seq.current.t);
        const hit = ITEMS.find((i) => i.keys.length === 2 && i.keys[1] === k);
        if (hit) {
          e.preventDefault();
          router.push(hit.href);
        }
        return;
      }
      if (k === "G") {
        seq.current.g = true;
        seq.current.t = setTimeout(() => (seq.current.g = false), 1200);
      }
    };
    const openIt = () => (setQ(""), setAt(0), setOpen(true));
    window.addEventListener("keydown", onKey);
    window.addEventListener("gp-cmd", openIt);
    return () => (window.removeEventListener("keydown", onKey), window.removeEventListener("gp-cmd", openIt));
  }, [open, router]);
  useEffect(() => {
    const d = dlg.current;
    if (open && d && !d.open) d.showModal();
    else if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={dlg} className="gp gp-cmd" aria-label="Command menu" onClose={() => setOpen(false)} onClick={(e) => e.target === dlg.current && setOpen(false)}>
      <div className="gp-cmd-box">
        <input
          className="gp-cmd-q"
          autoFocus
          placeholder="Go to a page or do something…"
          aria-label="Search pages and actions"
          role="combobox"
          aria-expanded="true"
          aria-controls="gp-cmd-list"
          aria-activedescendant={list[at] ? `gp-cmd-${at}` : undefined}
          value={q}
          onChange={(e) => (setQ(e.target.value), setAt(0))}
          onKeyDown={(e) => {
            const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (move) {
              e.preventDefault();
              setAt((a) => Math.max(0, Math.min(list.length - 1, a + move)));
            } else if (e.key === "Enter") {
              e.preventDefault();
              go(list[at]);
            }
          }}
        />
        <div id="gp-cmd-list" role="listbox" className="gp-cmd-list">
          {(["Do", "Go to"] as const).map((g) => {
            const rows = list.filter((i) => i.group === g);
            if (!rows.length) return null;
            return (
              <div key={g} role="group" aria-label={g}>
                <span className="gp-cmd-grp">{g}</span>
                {rows.map((i) => {
                  const idx = list.indexOf(i);
                  return (
                    <div key={i.label} id={`gp-cmd-${idx}`} role="option" aria-selected={idx === at} className="gp-cmd-item" onPointerMove={() => setAt(idx)} onClick={() => go(i)}>
                      <span>{i.label}</span>
                      <span className="gp-cmd-keys">{i.keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>
                    </div>
                  );
                })}
              </div>
            );
          })}
          {!list.length && <p className="gp-cmd-none">Nothing matches “{q}”.</p>}
        </div>
        <p className="gp-cmd-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></p>
      </div>
    </dialog>
  );
}

/** Top-bar button that opens the palette (shows the shortcut, so it's learned by seeing it). */
export function CommandButton() {
  return (
    <button type="button" className="gp-cmd-btn" aria-label="Search pages and actions (Command K)" onClick={() => window.dispatchEvent(new Event("gp-cmd"))}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <kbd>⌘K</kbd>
    </button>
  );
}
