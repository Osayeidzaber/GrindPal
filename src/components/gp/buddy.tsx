"use client";
import { MathText } from "@/components/gp/math-text";
import { MicButton } from "./mic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { Pending } from "./ui";

type Msg = { role: "user" | "assistant"; content: string };

/** "Ask Pal": study buddy chat (/api/explain). Explains and guides; it won't do homework for you. */
export function Buddy() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  // Other screens (the notes selection toolbar) can open Pal with a question ready to send.
  useEffect(() => {
    const ask = (e: Event) => {
      setText((e as CustomEvent<string>).detail);
      setOpen(true);
    };
    window.addEventListener("gp-ask", ask);
    return () => window.removeEventListener("gp-ask", ask);
  }, []);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const send = async (q = text) => {
    const message = q.trim();
    if (!message || busy) return;
    const history = msgs.slice(-6);
    setMsgs([...msgs, { role: "user", content: message }]);
    setText("");
    setBusy(true);
    try {
      const r = await api<{ reply: string; disclaimer: string }>("/api/explain", { body: { message, history } });
      setMsgs((m) => [...m, { role: "assistant", content: r.reply }]);
      setNote(r.disclaimer);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", content: (e as Error).message }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="gp-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        Ask Pal
      </button>
      <div className={`gp-buddy-scrim${open ? " on" : ""}`} onClick={() => setOpen(false)} aria-hidden />
      <aside className={`gp-buddy${open ? " on" : ""}`} aria-label="Ask Pal" aria-hidden={!open} inert={!open}>
        <header className="gp-buddy-head">
          <Image src="/pal/thinking.svg" alt="" width={40} height={40} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>Ask Pal</b>
            <div className="gp-sub">Explains things. Won&apos;t do your homework.</div>
          </div>
          {msgs.length > 0 && (
            <button type="button" className="gp-icon-btn" aria-label="New chat" onClick={() => (setMsgs([]), setNote(""))}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
            </button>
          )}
          <button type="button" className="gp-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div className="gp-buddy-body" aria-live="polite">
          {msgs.length === 0 && (
            <div className="gp-stack" style={{ gap: 12, marginTop: "auto" }}>
              <span className="gp-sub">Try asking</span>
              <div className="gp-list">
                {["Explain photosynthesis like I'm 12", "Why is x = 8 wrong for 3x + 5 = 20?", "I'm stressed about exams. Where do I start?"].map((q) => (
                  <button key={q} type="button" className="gp-buddy-try" onClick={() => send(q)}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <p key={i} className={`gp-msg ${m.role === "user" ? "me" : ""}`}>{m.role === "user" ? m.content : <MathText>{m.content}</MathText>}</p>
          ))}
          {busy && (
            <div className="gp-msg" role="status" aria-label="Pal is thinking">
              <Pending label="Pal is thinking…" lines={2} h={14} />
            </div>
          )}
          <div ref={end} />
        </div>
        <form className="gp-buddy-compose" onSubmit={(e) => (e.preventDefault(), send())}>
          <textarea ref={input} rows={1} className="gp-input" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())} placeholder="Ask about anything you're studying" aria-label="Message" />
          <MicButton label="Speak" onText={(t) => setText((x) => `${x.trimEnd()} ${t}`.trim())} />
          <button className="gp-send" aria-label="Send" disabled={busy || !text.trim()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          </button>
        </form>
        <span className="gp-note" style={{ textAlign: "center" }}>{note || "AI can make mistakes. Check with your notes or teacher."}</span>
      </aside>
    </>
  );
}
