"use client";
import { useEffect, useState, type RefObject } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";

/** Ask Pal about some text from anywhere: the Buddy panel opens with it filled in. */
export const askPal = (text: string) => window.dispatchEvent(new CustomEvent("gp-ask", { detail: text }));

/**
 * Floating toolbar over a note's textarea while text is selected: Highlight (wraps it in ==…==),
 * Make a flashcard (a "term: meaning" line becomes a card, by rules, no AI) and Ask Pal.
 */
export function SelectBar({ field, value, onChange, subjectId, noteId }: { field: RefObject<HTMLTextAreaElement | null>; value: string; onChange: (v: string) => void; subjectId?: string | null; noteId?: string | null }) {
  const [sel, setSel] = useState<{ a: number; b: number } | null>(null);
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    const check = () => {
      const a = el.selectionStart, b = el.selectionEnd;
      setSel(document.activeElement === el && b - a > 1 ? { a, b } : null);
    };
    const later = () => setTimeout(check, 0);
    el.addEventListener("select", check);
    el.addEventListener("mouseup", later);
    el.addEventListener("keyup", check);
    el.addEventListener("touchend", later);
    el.addEventListener("blur", () => setTimeout(check, 150));
    return () => {
      el.removeEventListener("select", check);
      el.removeEventListener("mouseup", later);
      el.removeEventListener("keyup", check);
      el.removeEventListener("touchend", later);
    };
  }, [field]);
  if (!sel) return null;
  const text = value.slice(sel.a, sel.b).trim();
  const keep = (e: React.PointerEvent) => e.preventDefault(); // don't steal the selection from the textarea
  const highlight = () => {
    onChange(`${value.slice(0, sel.a)}==${value.slice(sel.a, sel.b)}==${value.slice(sel.b)}`);
    setSel(null);
  };
  const card = async () => {
    const m = text.match(/^(.{1,300}?)\s*(?::|—|–| - )\s*([\s\S]{1,600})$/);
    if (!m) return void toast("Select a “term: meaning” line to make a card.");
    try {
      await api("/api/flashcards", { body: { cards: [{ front: m[1].trim(), back: m[2].trim(), subject_id: subjectId ?? null, note_id: noteId ?? null }] } });
      toast.success(`Card made: ${m[1].trim().slice(0, 40)}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <div className="gp-selbar" role="toolbar" aria-label="Selected text">
      <button type="button" onPointerDown={keep} onClick={highlight}>Highlight</button>
      <button type="button" onPointerDown={keep} onClick={card}>Make a flashcard</button>
      <button type="button" onPointerDown={keep} onClick={() => askPal(`Explain this from my notes: "${text.slice(0, 400)}"`)}>Ask Pal</button>
    </div>
  );
}
