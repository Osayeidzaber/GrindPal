// Levels: reaching level L needs 50 × (L−1) × L total XP (L2 = 100, L5 = 1000, L10 = 4500).
// The same formula is used in the database (buy_item level gate).

export const xpForLevel = (level: number) => 50 * (level - 1) * level;

export function levelFromXp(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return {
    level,
    xp,
    xpIntoLevel: xp - floor,
    xpForNext: next - floor,
    progress: Math.round((100 * (xp - floor)) / (next - floor)),
    rank: rankFor(level),
  };
}

const RANKS: [number, string][] = [
  [1, "Rookie"],
  [3, "Apprentice"],
  [5, "Grinder"],
  [8, "Scholar"],
  [12, "Sage"],
  [16, "Mastermind"],
  [20, "Legend"],
];

export function rankFor(level: number): string {
  let rank = RANKS[0][1];
  for (const [min, name] of RANKS) if (level >= min) rank = name;
  return rank;
}

/** XP a quest (task) will pay, mirrored from the reward_task trigger, for previews in the UI. */
export function questXp(estMinutes: number | null | undefined, onTime = true): number {
  const base = 20 + Math.floor(Math.min(estMinutes ?? 30, 120) / 2);
  return onTime ? Math.floor((base * 3) / 2) : base;
}
