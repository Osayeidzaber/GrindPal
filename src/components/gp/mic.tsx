"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";

type Live = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onerror: (() => void) | null };
type LiveCtor = new () => Live;
const liveCtor = () => { const w = window as unknown as { SpeechRecognition?: LiveCtor; webkitSpeechRecognition?: LiveCtor }; return w.SpeechRecognition || w.webkitSpeechRecognition; };

/* Speech to text: records with the browser's MediaRecorder, sends the clip to OUR /api/transcribe
   (OpenAI Whisper on Groq, Google Gemini as fallback). The browser's own free speech recognition listens at the same time
   and is used only if both providers fail. Text goes into the box; nothing else is sent until Check/Send. */
/** `icon`: just the mic glyph (and the timer while recording), for single-line boxes with no room for a label. */
export function MicButton({ onText, label = "Speak", icon = false }: { onText: (text: string) => void; label?: string; icon?: boolean }) {
  const [ok, setOk] = useState(false);
  const [state, setState] = useState<"idle" | "rec" | "busy">("idle");
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState("");
  const rec = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setOk(typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia), 0);
    return () => { clearTimeout(t); if (rec.current?.state === "recording") rec.current.stop(); };
  }, []);
  useEffect(() => {
    if (state !== "rec") return;
    const i = setInterval(() => setSecs((s) => (s >= 239 ? (rec.current?.stop(), s) : s + 1)), 1000);
    return () => clearInterval(i);
  }, [state]);
  if (!ok) return null;

  const start = async () => {
    setErr("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setErr("Allow the microphone to speak.");
    }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    // Our fallback: the browser's built-in recogniser runs alongside the recording.
    let heard = "";
    const L = liveCtor();
    const live = L ? new L() : null;
    if (live) {
      live.lang = navigator.language || "en-GB";
      live.continuous = true;
      live.interimResults = false;
      live.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) heard += ` ${e.results[i][0].transcript}`; };
      live.onerror = () => {};
      try { live.start(); } catch { /* already running */ }
    }
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      try { live?.stop(); } catch { /* stopped */ }
      await new Promise((res) => setTimeout(res, 400)); // let the last browser result land
      const type = (r.mimeType || "audio/webm").split(";")[0];
      const blob = new Blob(chunks, { type });
      if (blob.size < 1500) return setState("idle");
      setState("busy");
      try {
        const form = new FormData();
        form.set("audio", new File([blob], `speech.${type.includes("mp4") ? "m4a" : "webm"}`, { type }));
        form.set("lang", navigator.language || "en");
        onText((await api<{ text: string }>("/api/transcribe", { body: form })).text);
      } catch (e) {
        if (heard.trim()) onText(heard.trim());
        else setErr((e as Error).message);
      } finally {
        setState("idle");
      }
    };
    rec.current = r;
    r.start();
    setSecs(0);
    setState("rec");
  };

  return (
    <span className="mic">
      <button type="button" className={`${state === "rec" ? "btn pri mic-on" : "btn"}${icon ? " mic-icon" : ""}`} title={icon ? label : undefined} aria-pressed={state === "rec"} disabled={state === "busy"}
        onClick={() => (state === "rec" ? rec.current?.stop() : void start())} aria-label={state === "rec" ? "Stop and write it down" : label}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        {state === "rec" ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}${icon ? "" : " · tap to stop"}` : state === "busy" ? (icon ? "…" : "Writing it down…") : icon ? null : label}
      </button>
      {err && <span className="sm dm" role="alert">{err}</span>}
    </span>
  );
}
