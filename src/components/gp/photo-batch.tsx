"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Take several photos in a row: the camera opens, you snap a page, see it in the strip,
 * then "Take another" or "Done". "Choose photos" picks many from the gallery at once.
 * Nothing is sent until Done; the caller decides how many go to the AI per request.
 */
export function PhotoBatch({ max = 12, accept = "image/jpeg,image/png,image/webp", busy, locked, doneLabel = "Done", onDone, onChange, label = "Snap the page" }: {
  max?: number;
  accept?: string;
  busy?: boolean;
  /** Disabled without the "Reading…" label (e.g. while the result is being reviewed). */
  locked?: boolean;
  doneLabel?: string;
  label?: string;
  onDone: (files: File[]) => void;
  onChange?: (files: File[]) => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const cam = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const u = files.map((f) => URL.createObjectURL(f));
    const t = setTimeout(() => setUrls(u), 0);
    return () => (clearTimeout(t), u.forEach((x) => URL.revokeObjectURL(x)));
  }, [files]);

  const add = (list: FileList | null) => {
    if (!list?.length) return;
    const next = [...files, ...Array.from(list)].slice(0, max);
    setFiles(next);
    onChange?.(next);
  };
  const remove = (i: number) => {
    const next = files.filter((_, j) => j !== i);
    setFiles(next);
    onChange?.(next);
  };
  const full = files.length >= max;

  return (
    <div className="pb">
      {files.length === 0 ? (
        <button type="button" className="pb-start" disabled={busy} onClick={() => cam.current?.click()}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          <b>{label}</b>
          <span className="sm dm">Take as many pages as you need, then tap Done.</span>
        </button>
      ) : (
        <ol className="pb-strip" aria-label={`${files.length} photo${files.length > 1 ? "s" : ""}`}>
          {files.map((f, i) => (
            <li key={`${f.name}-${f.lastModified}-${i}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob previews, never sent anywhere */}
              {urls[i] && <img src={urls[i]} alt={`Page ${i + 1}`} />}
              <span className="pb-n">{i + 1}</span>
              {!busy && <button type="button" className="pb-x" aria-label={`Remove page ${i + 1}`} onClick={() => remove(i)}>×</button>}
            </li>
          ))}
          {!full && !busy && (
            <li><button type="button" className="pb-more" onClick={() => cam.current?.click()}><span aria-hidden>+</span>Take another</button></li>
          )}
        </ol>
      )}
      <div className="pb-acts">
        <button type="button" className="btn" disabled={busy || full} onClick={() => pick.current?.click()}>Choose photos</button>
        {files.length > 0 && <button type="button" className="btn pri" disabled={busy || locked} onClick={() => onDone(files)}>{busy ? "Reading…" : `${doneLabel} (${files.length})`}</button>}
      </div>
      <input ref={cam} type="file" accept={accept} capture="environment" hidden onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
      <input ref={pick} type="file" accept={accept} multiple hidden onChange={(e) => (add(e.target.files), (e.target.value = ""))} />
    </div>
  );
}
