"use client";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Sheet, usePhone } from "./sheet";

type Ask = { title: string; detail?: string; action: string };

/**
 * Replaces window.confirm(): a bottom sheet on phones, a small centred dialog on desktop.
 *   const [confirm, confirmUi] = useConfirm();
 *   if (!(await confirm({ title: "Delete X?", detail: "What goes with it.", action: "Delete" }))) return;
 *   ...render {confirmUi} anywhere in the component.
 */
export function useConfirm(): [(a: Ask) => Promise<boolean>, ReactNode] {
  const [ask, setAsk] = useState<Ask | null>(null);
  const answer = useRef<(yes: boolean) => void>(undefined);
  const phone = usePhone();
  const confirm = useCallback((a: Ask) => new Promise<boolean>((res) => ((answer.current = res), setAsk(a))), []);
  const done = (yes: boolean) => {
    answer.current?.(yes);
    answer.current = undefined;
    setAsk(null);
  };
  const body = ask && (
    <>
      {ask.detail && <p className="gp-sub cf-detail">{ask.detail}</p>}
      <div className="cf-row">
        <button type="button" className="gp-btn" onClick={() => done(false)}>Cancel</button>
        <button type="button" className="gp-btn gp-danger" onClick={() => done(true)}>{ask.action}</button>
      </div>
    </>
  );
  const ui = phone ? (
    <Sheet open={!!ask} onOpenChange={(o) => !o && done(false)} title={ask?.title ?? ""}>{body}</Sheet>
  ) : (
    <Dialog open={!!ask} onClose={() => done(false)} title={ask?.title ?? ""}>{body}</Dialog>
  );
  return [confirm, ui];
}

// The <dialog> itself is the click target for its own padding too, so only a click outside its box closes it.
const outside = (e: React.MouseEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
};

/** Native modal <dialog>: focus trap, Escape and the backdrop come with it. Focus starts on Cancel. */
function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (open && d && !d.open) d.showModal();
    else if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="cf-dialog" aria-labelledby={id} onCancel={(e) => (e.preventDefault(), onClose())} onClick={(e) => e.target === ref.current && outside(e) && onClose()}>
      <h2 id={id} className="cf-title">{title}</h2>
      {children}
    </dialog>
  );
}
