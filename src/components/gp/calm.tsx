"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pal } from "./pal";
import { Sheet, usePhone } from "./sheet";

/**
 * "Feeling overwhelmed?" (guide pain point: stressed, overwhelmed, no clear plan).
 * Three calm steps, no AI: one minute of slow breathing, then just ONE task, then the option to lighten tonight.
 * Simple, general tips only; not medical advice.
 */
export function Calm({ first, minutes }: { first?: { title: string; minutes: number }; minutes: number }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [breath, setBreath] = useState(0); // breaths done
  useEffect(() => {
    if (!open || step !== 0) return;
    const t = setInterval(() => setBreath((b) => b + 1), 8000); // 4s in, 4s out
    return () => clearInterval(t);
  }, [open, step]);
  const phone = usePhone();
  const card = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // Desktop overlay: Escape closes, Tab stays inside the card, focus returns to the link afterwards. (The phone sheet does this itself.)
  useEffect(() => {
    if (!open || phone) return;
    const back = opener.current;
    card.current?.querySelector<HTMLElement>("button, a")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      if (e.key !== "Tab" || !card.current) return;
      const f = [...card.current.querySelectorAll<HTMLElement>("button, a[href]")];
      if (!f.length) return;
      const [first, last] = [f[0], f[f.length - 1]];
      const to = e.shiftKey ? (document.activeElement === first ? last : null) : document.activeElement === last ? first : null;
      if (to) {
        e.preventDefault();
        to.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => (window.removeEventListener("keydown", key), back?.focus());
  }, [open, phone]);

  const content = (
    <>
              <div className="fx sp"><span className="tag">{step + 1} of 3</span><button type="button" className="copy" onClick={() => setOpen(false)}>Close</button></div>
              {step === 0 && (
                <>
                  <h2>Breathe with the circle</h2>
                  <p className="dm">In while it grows, out while it shrinks. Three slow breaths.</p>
                  <div className="calm-ring" aria-hidden><i /></div>
                  <p className="sm dm" aria-live="polite">{breath >= 3 ? "Nice. Ready when you are." : `Breath ${Math.min(breath + 1, 3)} of 3`}</p>
                  <button type="button" className="btn pri" onClick={() => setStep(1)}>{breath >= 3 ? "Next" : "Skip"}</button>
                </>
              )}
              {step === 1 && (
                <>
                  <Pal state="focus" size={80} />
                  <h2>Just one thing</h2>
                  {first ? (
                    <>
                      <p className="dm">Forget the rest of the list for now. Only this:</p>
                      <div className="row"><b style={{ flex: 1 }}>{first.title}</b><span className="tag">10 min</span></div>
                      <p className="sm dm">Ten minutes, then decide if you want to keep going.</p>
                      <div className="fx"><Link href="/tonight" className="btn pri" onClick={() => setOpen(false)}>Start 10 minutes</Link><button type="button" className="btn" onClick={() => setStep(2)}>Still too much</button></div>
                    </>
                  ) : (
                    <>
                      <p className="dm">Nothing is planned for tonight. Write down whatever is on your mind in your diary, then rest.</p>
                      <button type="button" className="btn" onClick={() => setStep(2)}>Next</button>
                    </>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <h2>Make tonight lighter</h2>
                  <p className="dm">{minutes ? `Tonight is about ${minutes} minutes. ` : ""}On Tonight, &ldquo;Too much tonight?&rdquo; moves anything not due tomorrow to a free evening, so tonight is only what matters.</p>
                  <div className="fx"><Link href="/tonight" className="btn pri" onClick={() => setOpen(false)}>Lighten tonight</Link><button type="button" className="btn" onClick={() => setOpen(false)}>I&apos;m OK now</button></div>
                </>
              )}
              <p className="sm dm calm-note">These are general study tips, not medical advice. If you often feel stressed or low, talk to a parent, a teacher or your school counsellor.</p>
    </>
  );
  const start = () => (setStep(0), setBreath(0), setOpen(true));
  return (
    <>
      <button ref={opener} type="button" className="calm-link" onClick={start}>Feeling overwhelmed?</button>
      {phone ? (
        <Sheet open={open} onOpenChange={setOpen} title="Take a breath"><div className="calm-card">{content}</div></Sheet>
      ) : (
        open &&
        createPortal(
          <div className="gp calm" role="dialog" aria-modal="true" aria-label="Take a breath" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
            <div ref={card} className="calm-card">{content}</div>
          </div>,
          document.body,
        )
      )}
    </>
  );
}
