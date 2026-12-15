"use client";
import { Pal, type PalState } from "./pal";

/** Profile pictures without photos: Pal in a mood, on a colour. Stored as "<mood>:<colour>". */
export const AVATAR_MOODS: PalState[] = ["grind", "focus", "done", "celebrate", "thinking", "love", "sleepy", "hyped"];
export const AVATAR_COLOURS: Record<string, string> = {
  mint: "oklch(0.88 0.08 180)",
  lav: "oklch(0.82 0.09 295)",
  pink: "oklch(0.72 0.17 350)",
  orange: "oklch(0.82 0.12 65)",
  sky: "oklch(0.8 0.1 240)",
  lime: "oklch(0.85 0.13 130)",
};

export function parseAvatar(v: string | null | undefined) {
  const [mood, colour] = (v ?? "").split(":");
  if (!AVATAR_MOODS.includes(mood as PalState) || !AVATAR_COLOURS[colour]) return null;
  return { mood: mood as PalState, colour };
}

/** The picked avatar, or the first letter of the nickname as a fallback. */
export function Avatar({ value, name, size = 44 }: { value?: string | null; name?: string; size?: number }) {
  const a = parseAvatar(value);
  return (
    <span className="gp-av" style={{ width: size, height: size, flexShrink: 0, background: a ? AVATAR_COLOURS[a.colour] : "var(--lav)" }} aria-hidden>
      {a ? <Pal state={a.mood} size={Math.round(size * 0.92)} /> : <b style={{ fontSize: size * 0.42 }}>{(name ?? "?").trim().charAt(0).toUpperCase() || "?"}</b>}
    </span>
  );
}
