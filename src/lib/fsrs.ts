/**
 * FSRS-4.5 spaced repetition (Ye, open-spaced-repetition). Each card carries a memory state:
 * stability S (days until recall probability falls to 90%) and difficulty D (1–10).
 * Recall probability decays as a power law R(t) = (1 + F·t/S)^-0.5; the next review is set for when R hits 90%.
 */
export const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5;
const FACTOR = 19 / 81;
export const TARGET_RETENTION = 0.9;

/** Ratings: 1 Again (forgot), 3 Good (knew it). The app has two buttons. */
export type Rating = 1 | 3;
export type MemoryState = { stability: number; difficulty: number };

const clampD = (d: number) => Math.min(10, Math.max(1, d));
const initDifficulty = (g: Rating) => clampD(W[4] - (g - 3) * W[5]);

export const retrievability = (elapsedDays: number, stability: number) => Math.pow(1 + (FACTOR * elapsedDays) / stability, DECAY);

export const intervalDays = (stability: number) =>
  Math.max(1, Math.round((stability / FACTOR) * (Math.pow(TARGET_RETENTION, 1 / DECAY) - 1)));

/** New memory state after a review. `prev` null = first review of the card. */
export function review(prev: MemoryState | null, elapsedDays: number, g: Rating): MemoryState {
  if (!prev) return { stability: W[g - 1], difficulty: initDifficulty(g) };
  const { stability: s, difficulty: d } = prev;
  const r = retrievability(Math.max(0, elapsedDays), s);
  const difficulty = clampD(W[7] * initDifficulty(3) + (1 - W[7]) * (d - W[6] * (g - 3)));
  const stability = g === 1
    ? Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)))
    : s * (Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) + 1);
  return { stability, difficulty };
}
