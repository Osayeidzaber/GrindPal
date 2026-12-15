import { fmtMin } from "./client";

export type WrappedData = {
  nickname: string;
  weekLabel: string;
  minsThisWeek: number;
  minsLastWeek: number;
  tasksDone: number;
  activeDays: number;
  streak: number;
  level: number;
  rank: string;
  coins: number;
  bestDay: { name: string; minutes: number } | null;
  topSubject: { name: string; minutes: number; color: string } | null;
  quietSubject: string | null;
  quizAvg: number | null;
  quizCount: number;
  friendRank: number | null;
  friendCount: number;
  dailyMinutes: number[];
};

type Theme = { name: string; bg1: string; bg2: string; card: string; accent: string; ink: string; secondary: string };
const THEMES: Theme[] = [
  { name: "Night Mint", bg1: "#14131a", bg2: "#122626", card: "rgba(255,255,255,0.06)", accent: "#98e8de", ink: "#14131a", secondary: "#c9b6f2" },
  { name: "Plum Stage", bg1: "#16121d", bg2: "#3b1b42", card: "rgba(255,255,255,0.07)", accent: "#ff7ac6", ink: "#1a111d", secondary: "#98e8de" },
  { name: "Lavender Haze", bg1: "#14131f", bg2: "#292246", card: "rgba(255,255,255,0.06)", accent: "#c9b6f2", ink: "#171422", secondary: "#f5c77e" },
  { name: "Sunset Desk", bg1: "#181316", bg2: "#3a2417", card: "rgba(255,255,255,0.06)", accent: "#f5b873", ink: "#1e140e", secondary: "#98e8de" },
  { name: "Midnight Cyan", bg1: "#10151c", bg2: "#142f3e", card: "rgba(255,255,255,0.06)", accent: "#7ce0f9", ink: "#0f1920", secondary: "#c9b6f2" },
  { name: "Berry Neon", bg1: "#18111a", bg2: "#3d1630", card: "rgba(255,255,255,0.07)", accent: "#ff66a8", ink: "#1c0e17", secondary: "#98e8de" },
  { name: "Emerald Lamp", bg1: "#111716", bg2: "#163529", card: "rgba(255,255,255,0.06)", accent: "#7de8b0", ink: "#0f1c16", secondary: "#f5c77e" },
  { name: "Cosmic Indigo", bg1: "#12121f", bg2: "#21214a", card: "rgba(255,255,255,0.06)", accent: "#a8b4ff", ink: "#121324", secondary: "#98e8de" },
];

const PATTERNS = ["starfield", "rings", "grid", "dots", "waves", "radar", "aura", "rays"] as const;

const COMPARISONS: ((m: number) => string)[] = [
  (m) => `That's ${(m / 42).toFixed(1)} TV episodes you traded for brainpower.`,
  (m) => `Longer than ${(m / 45).toFixed(1)} halves of a football match.`,
  (m) => `About ${Math.max(1, Math.round(m / 3.5))} songs on loop — except you actually learned.`,
  (m) => `Equal to walking ${(m * 0.08).toFixed(1)} km, with your neurons doing the cardio.`,
  (m) => `Enough time to bake ${Math.max(1, Math.round(m / 22))} batches of cookies.`,
  (m) => `You dodged roughly ${Math.max(10, Math.round(m * 2.4))} mindless scroll clips.`,
  (m) => `Like playing ${Math.max(1, Math.round(m / 10))} blitz chess games back to back.`,
  (m) => `${Math.max(1, Math.round(m / 15))} mini-boss battles won at your desk.`,
  (m) => `That's ${(m / 120).toFixed(1)} full-length movies worth of pure focus.`,
  (m) => `Enough focus to brew ${Math.max(1, Math.round(m / 6))} cups of chai.`,
  (m) => `${Math.max(1, Math.round(m / 25))} full Pomodoro sprints in the bank.`,
  (m) => `${Math.max(1, Math.round(m * 60)).toLocaleString()} seconds your future exam self owes you.`,
];

const HEADLINES: ((d: WrappedData) => string)[] = [
  (d) => (d.minsThisWeek >= d.minsLastWeek ? "Momentum unlocked." : "Quiet week, big comeback loading."),
  (d) => (d.streak >= 7 ? "Streak machine in the building." : "Showing up beats cramming."),
  (d) => (d.topSubject ? `${d.topSubject.name} had your whole desk.` : "Fresh desk, fresh start."),
  (d) => (d.friendRank === 1 ? "Top of the friend group. Heavy is the crown." : "Steady wins the semester."),
  (d) => (d.activeDays >= 5 ? "Five-day-plus habit energy." : "Small sessions stack faster than you think."),
  (d) => (d.quizAvg !== null && d.quizAvg >= 80 ? "Quiz shark behaviour." : "Every mistake logged is a mark saved."),
  (d) => (d.tasksDone >= 5 ? "Checklist demolisher." : "Progress over perfection."),
  () => "No panic. Just a lamp and a plan.",
  () => "Built for calm nights, not 2 AM cramming.",
  (d) => `Level ${d.level} ${d.rank} energy all week.`,
];

export const TOTAL_WRAPPED_VARIANTS = THEMES.length * PATTERNS.length * COMPARISONS.length * HEADLINES.length;

export function hashInt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickArchetype(d: WrappedData): { title: string; sub: string } {
  if (d.friendRank === 1 && d.friendCount > 0) return { title: "The Leaderboard Boss", sub: "Finished #1 among friends this week" };
  if (d.streak >= 14) return { title: "The Unshakeable", sub: `${d.streak} days straight without blinking` };
  if (d.streak >= 7) return { title: "The Streak Machine", sub: `${d.streak}-day study streak active` };
  if (d.minsThisWeek >= 300) return { title: "The Deep Diver", sub: "5+ hours of real timed focus" };
  if (d.quizAvg !== null && d.quizAvg >= 85) return { title: "The Quiz Shark", sub: `${d.quizAvg}% quiz average this week` };
  if (d.minsLastWeek > 0 && d.minsThisWeek > d.minsLastWeek * 1.25) return { title: "The Comeback Kid", sub: "Up big from last week" };
  if (d.tasksDone >= 8) return { title: "The Checklist Slayer", sub: `${d.tasksDone} homework tasks cleared` };
  if (d.activeDays >= 6) return { title: "The Daily Ritualist", sub: `Showed up ${d.activeDays} of 7 days` };
  if (d.topSubject && d.minsThisWeek > 0) return { title: `The ${d.topSubject.name} Specialist`, sub: `Locked in on ${d.topSubject.name}` };
  if (d.minsThisWeek >= 90) return { title: "The Night Desk Grinder", sub: "Calm, steady focus sessions" };
  return { title: "The Fresh Starter", sub: "One 10-minute session starts the wave" };
}

export function getWrappedVariant(d: WrappedData, seed: number) {
  const h = hashInt(`${d.weekLabel}:${d.nickname}:${seed}`);
  const themeIdx = h % THEMES.length;
  const patternIdx = Math.floor(h / THEMES.length) % PATTERNS.length;
  const compIdx = Math.floor(h / (THEMES.length * PATTERNS.length)) % COMPARISONS.length;
  const headIdx = Math.floor(h / (THEMES.length * PATTERNS.length * COMPARISONS.length)) % HEADLINES.length;
  const edition = (h % TOTAL_WRAPPED_VARIANTS) + 1;
  return {
    edition,
    total: TOTAL_WRAPPED_VARIANTS,
    theme: THEMES[themeIdx],
    pattern: PATTERNS[patternIdx],
    comparison: COMPARISONS[compIdx](Math.max(10, d.minsThisWeek)),
    headline: HEADLINES[headIdx](d),
    archetype: pickArchetype(d),
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function drawPattern(ctx: CanvasRenderingContext2D, pattern: (typeof PATTERNS)[number], accent: string, w: number, h: number, seed: number) {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  if (pattern === "starfield") {
    for (let i = 0; i < 65; i++) {
      const sx = ((seed * 31 + i * 197) % (w - 80)) + 40;
      const sy = ((seed * 17 + i * 263) % (h - 80)) + 40;
      ctx.globalAlpha = 0.08 + ((i % 4) * 0.04);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === "rings") {
    ctx.globalAlpha = 0.08;
    ctx.lineWidth = 2;
    for (let r = 120; r <= 780; r += 110) {
      ctx.beginPath();
      ctx.arc(w * 0.85, h * 0.16, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (pattern === "grid") {
    ctx.globalAlpha = 0.05;
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  } else if (pattern === "dots") {
    ctx.globalAlpha = 0.08;
    for (let x = 36; x < w; x += 56) for (let y = 36; y < h; y += 56) {
      ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (pattern === "waves") {
    ctx.globalAlpha = 0.08;
    ctx.lineWidth = 2;
    for (let row = 0; row < 8; row++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = 140 + row * 150 + Math.sin(x / 110 + row + seed) * 28;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (pattern === "radar") {
    ctx.globalAlpha = 0.07;
    ctx.lineWidth = 2;
    for (let r = 140; r <= 680; r += 120) {
      ctx.beginPath();
      ctx.arc(w * 0.15, h * 0.88, r, -Math.PI / 2, 0);
      ctx.stroke();
    }
  } else if (pattern === "rays") {
    ctx.globalAlpha = 0.05;
    ctx.lineWidth = 3;
    for (let a = 0; a < 14; a++) {
      const ang = (a / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.8, h * 0.15);
      ctx.lineTo(w * 0.8 + Math.cos(ang) * 1400, h * 0.15 + Math.sin(ang) * 1400);
      ctx.stroke();
    }
  } else {
    const g = ctx.createRadialGradient(w * 0.78, h * 0.18, 20, w * 0.78, h * 0.18, 520);
    g.addColorStop(0, accent);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number, maxLines = 3): number {
  const words = text.split(/\s+/);
  let line = "";
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines++;
      if (lines >= maxLines) { ctx.fillText(`${line}…`, x, y); return y + lineH; }
      ctx.fillText(line, x, y);
      line = word;
      y += lineH;
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lineH; }
  return y;
}

export function downloadWrappedPng(d: WrappedData, seed: number) {
  const v = getWrappedVariant(d, seed);
  const W = 1080, H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, v.theme.bg1);
  bg.addColorStop(1, v.theme.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawPattern(ctx, v.pattern, v.theme.accent, W, H, seed + v.edition);

  const pad = 72;
  // Header: GrindPal + Edition badge
  ctx.font = "900 42px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f7f6fb";
  ctx.fillText("Grind", pad, 108);
  const gw = ctx.measureText("Grind").width;
  ctx.fillStyle = "#ff2d95";
  ctx.fillText("Pal", pad + gw, 108);

  const badge = `WRAPPED · #${v.edition.toLocaleString()} / ${v.total.toLocaleString()}`;
  ctx.font = "700 20px system-ui, -apple-system, sans-serif";
  const bw = ctx.measureText(badge).width + 36;
  roundRect(ctx, W - pad - bw, 74, bw, 44, 999);
  ctx.fillStyle = v.theme.card;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = v.theme.accent;
  ctx.fillText(badge, W - pad - bw + 18, 103);

  // Archetype pill + Student name + Headline
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = v.theme.accent;
  ctx.fillText(`${d.nickname.toUpperCase()} · ${d.weekLabel.toUpperCase()}`, pad, 180);

  ctx.font = "800 66px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#f7f6fb";
  let cy = wrapText(ctx, v.archetype.title, pad, 256, W - pad * 2, 74, 2);

  ctx.font = "500 28px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "rgba(247,246,251,0.75)";
  cy = wrapText(ctx, `${v.headline} ${v.comparison}`, pad, cy + 8, W - pad * 2, 38, 2);

  // Hero stat tile: Focus minutes + 7-day bars
  const heroY = Math.max(410, cy + 20);
  roundRect(ctx, pad, heroY, W - pad * 2, 270, 32);
  ctx.fillStyle = v.theme.accent;
  ctx.fill();

  ctx.fillStyle = v.theme.ink;
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText("TIMED FOCUS THIS WEEK", pad + 36, heroY + 54);
  ctx.font = "900 104px system-ui, -apple-system, sans-serif";
  ctx.fillText(fmtMin(d.minsThisWeek), pad + 36, heroY + 162);
  const diff = d.minsThisWeek - d.minsLastWeek;
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    d.minsLastWeek > 0
      ? `${diff >= 0 ? "▲" : "▼"} ${fmtMin(Math.abs(diff))} vs last week · ${d.activeDays}/7 active days`
      : `${d.activeDays}/7 active days · Level ${d.level} ${d.rank}`,
    pad + 36,
    heroY + 224,
  );

  // Mini 7-day bar chart inside right side of hero tile
  const bars = d.dailyMinutes.slice(-7);
  const maxBar = Math.max(30, ...bars);
  const barAreaX = W - pad - 310;
  bars.forEach((m, idx) => {
    const bh = Math.max(10, Math.round((150 * m) / maxBar));
    roundRect(ctx, barAreaX + idx * 38, heroY + 215 - bh, 26, bh, 8);
    ctx.fillStyle = idx === bars.length - 1 ? v.theme.ink : "rgba(20,19,26,0.32)";
    ctx.fill();
  });

  // 2x2 Bento Stat Grid
  const gridY = heroY + 298;
  const colW = (W - pad * 2 - 24) / 2;
  const rowH = 190;
  const cells: [string, string, string][] = [
    ["STREAK & LEVEL", `${d.streak}d`, `Level ${d.level} · ${d.coins} coins`],
    ["TOP SUBJECT", d.topSubject ? d.topSubject.name : "Fresh week", d.topSubject ? `${fmtMin(d.topSubject.minutes)} in 14 days` : "Pick one tonight"],
    ["BEST DAY", d.bestDay ? d.bestDay.name : "—", d.bestDay ? `${fmtMin(d.bestDay.minutes)} focused` : "Start a focus session"],
    [
      d.friendRank ? "FRIENDS RANK" : "HOMEWORK DONE",
      d.friendRank ? `#${d.friendRank}` : String(d.tasksDone),
      d.friendRank ? `of ${d.friendCount + 1} · ${d.tasksDone} tasks done` : d.quizAvg !== null ? `${d.quizAvg}% quiz avg (${d.quizCount})` : "Real study, zero fluff",
    ],
  ];

  cells.forEach(([label, big, sub], idx) => {
    const cx = pad + (idx % 2) * (colW + 24);
    const rY = gridY + Math.floor(idx / 2) * (rowH + 24);
    roundRect(ctx, cx, rY, colW, rowH, 28);
    ctx.fillStyle = v.theme.card;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(247,246,251,0.62)";
    ctx.fillText(label, cx + 30, rY + 48);

    ctx.font = "800 54px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = idx === 1 && d.topSubject ? v.theme.secondary : "#f7f6fb";
    const shownBig = big.length > 12 ? `${big.slice(0, 11)}…` : big;
    ctx.fillText(shownBig, cx + 30, rY + 118);

    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(247,246,251,0.72)";
    ctx.fillText(sub, cx + 30, rY + 160);
  });

  // Footer strip
  const footY = H - 72;
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "rgba(247,246,251,0.55)";
  ctx.fillText(`Theme: ${v.theme.name} · ${v.pattern} · Messy diary, calm night.`, pad, footY);
  ctx.fillStyle = v.theme.accent;
  const tag = "grindpal.vercel.app";
  ctx.fillText(tag, W - pad - ctx.measureText(tag).width, footY);

  const a = document.createElement("a");
  a.download = `grindpal-wrapped-${d.weekLabel.replace(/\s+/g, "-").toLowerCase()}.png`;
  a.href = canvas.toDataURL("image/png");
  a.click();
}
