"use client";
import { useEffect, useState, useSyncExternalStore } from "react";

const noSub = () => () => {};

function cleanForSpeech(raw: string): string {
  return raw
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 over $2")
    .replace(/\\sqrt\{([^}]+)\}/g, "square root of $1")
    .replace(/\\times/g, " times ")
    .replace(/\\pm/g, " plus or minus ")
    .replace(/\\lambda/g, " lambda ")
    .replace(/\\sin/g, " sine ")
    .replace(/\\cos/g, " cosine ")
    .replace(/\\tan/g, " tangent ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[$`*_=#>[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function ReadAloud({ text, label = "Read aloud" }: { text: string; label?: string }) {
  const supported = useSyncExternalStore(noSub, () => typeof window !== "undefined" && "speechSynthesis" in window, () => false);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<1 | 1.25>(1);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [text]);

  if (!supported) return null;
  const spoken = cleanForSpeech(text);
  if (!spoken) return null;

  const stop = () => {
    window.speechSynthesis.cancel();
    setPlaying(false);
  };

  const speak = (r: 1 | 1.25) => {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(spoken);
    u.rate = r;
    u.onend = () => setPlaying(false);
    u.onerror = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(u);
  };

  const toggleRate = () => {
    const next = rate === 1 ? 1.25 : 1;
    setRate(next);
    if (playing) speak(next);
  };

  return (
    <span className="fx" style={{ gap: 6, flexWrap: "nowrap" }}>
      <button type="button" className="btn" style={{ minHeight: 38, padding: "0 14px", fontSize: 13 }} onClick={() => (playing ? stop() : speak(rate))} aria-pressed={playing}>
        {playing ? "Stop reading" : label}
      </button>
      {playing && (
        <button type="button" className="copy" onClick={toggleRate} aria-label="Reading speed">
          {rate}×
        </button>
      )}
    </span>
  );
}
