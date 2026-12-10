import type { Mood } from "@/lib/game/companions";

/** Every state Pal can be in. Game moods (hyped, proud, focused, worried, sleepy, welcome) are accepted as-is. */
export type PalState =
  | "idle" | "grind" | "focus" | "thinking" | "talking" | "done" | "celebrate" | "proud"
  | "hyped" | "panic" | "worried" | "sad" | "sleepy" | "welcome" | "love";

const INK = "#1A1033";
const MINT = "#98E8DE";
const PINK = "#D552A3";

type Eyes = "open" | "happy" | "closed" | "half" | "wide" | "heart" | "sparkle" | "down";
type Face = { eyes: Eyes; brows?: string; mouth: string | "o" | "big" | "talk"; look?: boolean; fx?: Fx[] };
type Fx = "dropR" | "dropL" | "tear" | "spark" | "zzz" | "hearts" | "confetti" | "stars" | "wave";

const BROW = {
  neutral: "M60 102l26 2M140 102l-26 2",
  angry: "M58 104l28 7M142 104l-28 7",
  raised: "M60 100q14-8 28 0M112 100q14-8 28 0",
  sad: "M60 106l26-8M140 106l-26-8",
  flat: "M58 108h30M112 108h30",
};
const MOUTH = {
  smile: "M86 156c8 9 20 9 28 0",
  flat: "M90 158h20",
  frown: "M86 164c8-9 20-9 28 0",
  wavy: "M84 160q6-6 12 0t12 0t12 0",
  smug: "M88 154c10 8 22 6 28-4",
};

const FACES: Record<PalState, Face> = {
  idle: { eyes: "open", brows: BROW.neutral, mouth: MOUTH.smile },
  grind: { eyes: "open", brows: BROW.angry, mouth: MOUTH.smile, fx: ["dropR"] },
  focus: { eyes: "half", brows: BROW.flat, mouth: MOUTH.flat },
  thinking: { eyes: "open", brows: BROW.raised, mouth: "o", look: true, fx: ["spark"] },
  talking: { eyes: "open", brows: BROW.neutral, mouth: "talk" },
  done: { eyes: "happy", mouth: "big", fx: ["stars"] },
  celebrate: { eyes: "happy", mouth: "big", fx: ["confetti"] },
  proud: { eyes: "happy", brows: BROW.neutral, mouth: MOUTH.smug, fx: ["spark"] },
  hyped: { eyes: "sparkle", brows: BROW.raised, mouth: "big", fx: ["stars"] },
  panic: { eyes: "wide", brows: BROW.sad, mouth: "o", fx: ["dropR", "dropL"] },
  worried: { eyes: "open", brows: BROW.sad, mouth: MOUTH.wavy, fx: ["dropR"] },
  sad: { eyes: "down", brows: BROW.sad, mouth: MOUTH.frown, fx: ["tear"] },
  sleepy: { eyes: "closed", mouth: MOUTH.flat, fx: ["zzz"] },
  welcome: { eyes: "happy", mouth: MOUTH.smile, fx: ["wave"] },
  love: { eyes: "heart", mouth: MOUTH.smile, fx: ["hearts"] },
};

// Game moods map onto Pal states.
const ALIAS: Record<string, PalState> = { focused: "focus" };

const heart = (cx: number, cy: number, s = 1) =>
  `M${cx} ${cy + 12 * s}c${-14 * s} ${-10 * s} ${-20 * s} ${-16 * s} ${-20 * s} ${-24 * s}a${10 * s} ${10 * s} 0 0 1 ${20 * s} ${-4 * s}a${10 * s} ${10 * s} 0 0 1 ${20 * s} ${4 * s}c0 ${8 * s} ${-6 * s} ${14 * s} ${-20 * s} ${24 * s}z`;
const star = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}l${r * 0.25} ${r * 0.75} ${r * 0.75} ${r * 0.25}-${r * 0.75} ${r * 0.25}-${r * 0.25} ${r * 0.75}-${r * 0.25}-${r * 0.75}-${r * 0.75}-${r * 0.25} ${r * 0.75}-${r * 0.25}z`;
const drop = (cx: number, cy: number, r: number) => `M${cx} ${cy}s${r} ${r * 1.25} ${r} ${r * 1.8}a${r} ${r} 0 0 1 ${-2 * r} 0c0-${r * 0.55} ${r}-${r * 1.8} ${r}-${r * 1.8}z`;

function EyesPart({ kind, look }: { kind: Eyes; look?: boolean }) {
  const whites = (rx = 17, ry = 20) => (
    <>
      <ellipse cx="76" cy="124" rx={rx} ry={ry} fill="#fff" />
      <ellipse cx="124" cy="124" rx={rx} ry={ry} fill="#fff" />
    </>
  );
  const pupils = (dx: number, dy: number, r: number, shine = 3) => (
    <g className={look ? "pal-look" : undefined} stroke="none">
      <circle cx={76 + dx} cy={124 + dy} r={r} fill={INK} />
      <circle cx={124 + dx} cy={124 + dy} r={r} fill={INK} />
      <circle cx={79 + dx} cy={120 + dy} r={shine} fill="#fff" />
      <circle cx={127 + dx} cy={120 + dy} r={shine} fill="#fff" />
    </g>
  );
  switch (kind) {
    case "happy":
      return <path d="M62 128c8-12 20-12 28 0M110 128c8-12 20-12 28 0" fill="none" />;
    case "closed":
      return <path d="M62 124c8 8 20 8 28 0M110 124c8 8 20 8 28 0" fill="none" />;
    case "half":
      return (
        <g className="pal-blink">
          <path d="M59 118a17 17 0 0 0 34 0zM107 118a17 17 0 0 0 34 0z" fill="#fff" />
          <g stroke="none">
            <circle cx="80" cy="126" r="7" fill={INK} />
            <circle cx="128" cy="126" r="7" fill={INK} />
          </g>
        </g>
      );
    case "wide":
      return (
        <g className="pal-blink">
          {whites(19, 23)}
          {pupils(0, 2, 5, 0)}
        </g>
      );
    case "heart":
      return <path className="pal-beat" d={`${heart(76, 116)}${heart(124, 116)}`} fill={PINK} />;
    case "sparkle":
      return (
        <g className="pal-blink">
          {whites()}
          {pupils(3, 3, 10, 4)}
        </g>
      );
    case "down":
      return (
        <g className="pal-blink">
          {whites()}
          {pupils(0, 8, 8)}
        </g>
      );
    default:
      return (
        <g className="pal-blink">
          {whites()}
          {pupils(5, 3, 8)}
        </g>
      );
  }
}

function MouthPart({ mouth }: { mouth: Face["mouth"] }) {
  if (mouth === "o") return <ellipse cx="100" cy="160" rx="7" ry="8" fill={INK} stroke="none" />;
  if (mouth === "big") return <path d="M80 148c0 22 40 22 40 0z" fill={INK} />;
  if (mouth === "talk") return <ellipse className="pal-talk" cx="100" cy="158" rx="10" ry="7" fill={INK} />;
  return <path d={mouth} fill="none" />;
}

function Effects({ fx }: { fx: Fx[] }) {
  return (
    <>
      {fx.includes("dropR") && <path className="pal-drip" d={drop(178, 128, 12)} fill={MINT} />}
      {fx.includes("dropL") && <path className="pal-drip" style={{ animationDelay: "0.6s" }} d={drop(22, 120, 10)} fill={MINT} />}
      {fx.includes("tear") && <path className="pal-drip" d={drop(66, 146, 6)} fill={MINT} />}
      {fx.includes("spark") && <path className="pal-twinkle" d={star(156, 30, 14)} fill={MINT} />}
      {fx.includes("stars") && (
        <>
          <path className="pal-twinkle" d={star(170, 36, 14)} fill={MINT} />
          <path className="pal-twinkle" style={{ animationDelay: "0.5s" }} d={star(28, 60, 10)} fill={PINK} />
        </>
      )}
      {fx.includes("zzz") && (
        <g fill="none" stroke={MINT /* ink would vanish on the dark app background */}>
          <path className="pal-float" d="M158 34h16l-16 18h16" />
          <path className="pal-float" style={{ animationDelay: "1.3s" }} d="M178 6h11l-11 12h11" />
        </g>
      )}
      {fx.includes("hearts") && (
        <>
          <path className="pal-float" d={heart(170, 30, 0.6)} fill={PINK} />
          <path className="pal-float" style={{ animationDelay: "1.2s" }} d={heart(34, 44, 0.45)} fill={PINK} />
        </>
      )}
      {fx.includes("confetti") && (
        <g stroke="none">
          {[
            [30, MINT, 0], [62, PINK, 0.4], [140, MINT, 0.8], [172, "#FEF3C7", 0.2], [100, PINK, 1.1], [16, "#FEF3C7", 0.7],
          ].map(([x, c, d], i) => (
            <rect key={i} className="pal-fall" x={x as number} y="-6" width="8" height="12" rx="2" fill={c as string} style={{ animationDelay: `${d}s` }} />
          ))}
        </g>
      )}
      {fx.includes("wave") && (
        <g className="pal-wave">
          <ellipse cx="18" cy="118" rx="13" ry="16" fill="#5003C0" />
          <path d="M12 110v-8M20 108v-9M27 111v-7" fill="none" />
        </g>
      )}
    </>
  );
}

/**
 * Pal, the GrindPal mascot, drawn and animated in one SVG: blinks, bobs, and moves to match its state.
 * Decorative by default; pass `label` when Pal carries meaning (e.g. "Pal is worried about overdue work").
 * Motion stops under prefers-reduced-motion.
 */
export function Pal({ state = "idle", size = 120, label }: { state?: PalState | Mood; size?: number; label?: string }) {
  const s: PalState = ALIAS[state] ?? (state as PalState);
  const face = FACES[s] ?? FACES.idle;
  const fx = face.fx ?? [];
  return (
    <svg
      className={`pal pal-${s}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <g stroke={INK} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round">
        <g className="pal-b">
          <path d="M100 22c50 0 76 36 76 86 0 52-30 80-76 80s-76-28-76-80c0-50 26-86 76-86z" fill="#5003C0" />
          <path d="M27 76c42-18 104-18 146 0l-3 22c-40-15-100-15-140 0z" fill={PINK} />
          <g className="pal-tails">
            <path d="M168 82c16-12 30-6 28 8-8-4-18-3-26 2z" fill={PINK} />
            <path d="M168 90c16 4 24 16 18 26-4-9-12-14-21-15z" fill={PINK} />
          </g>
          <EyesPart kind={face.eyes} look={face.look} />
          {face.brows && <path d={face.brows} fill="none" />}
          <MouthPart mouth={face.mouth} />
          <g stroke="none" opacity={s === "love" || s === "proud" ? 1 : 0.85}>
            <ellipse cx="56" cy="152" rx={s === "love" || s === "proud" ? 12 : 10} ry="6" fill={PINK} />
            <ellipse cx="144" cy="152" rx={s === "love" || s === "proud" ? 12 : 10} ry="6" fill={PINK} />
          </g>
        </g>
        <Effects fx={fx} />
      </g>
    </svg>
  );
}

export const PAL_STATES = Object.keys(FACES) as PalState[];
