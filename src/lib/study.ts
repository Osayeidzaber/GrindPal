/** Study space: shared, client-safe rules (no AI). */
export const LEVELS = [
  { id: "o_level", name: "O Level", board: "cambridge" },
  { id: "igcse", name: "IGCSE", board: "cambridge" },
  { id: "as_level", name: "AS Level", board: "cambridge" },
  { id: "a_level", name: "A Level", board: "cambridge" },
  { id: "ssc", name: "SSC", board: "national_bd" },
  { id: "hsc", name: "HSC", board: "national_bd" },
  { id: "ib", name: "IB", board: "ib" },
  { id: "other", name: "Other", board: "other" },
] as const;
export type Level = (typeof LEVELS)[number]["id"];
export const levelName = (l?: string | null) => LEVELS.find((x) => x.id === l)?.name ?? null;

export const DOC_KINDS = [
  { id: "past_paper", name: "Past paper", short: "PP" },
  { id: "test_paper", name: "Test paper", short: "TP" },
  { id: "mark_scheme", name: "Mark scheme", short: "MS" },
  { id: "worksheet", name: "Worksheet", short: "WS" },
] as const;
export type DocKind = (typeof DOC_KINDS)[number]["id"];

export const SESSIONS: Record<string, { value: string; label: string }[]> = {
  board: [{ value: "may_june", label: "May/June" }, { value: "oct_nov", label: "Oct/Nov" }, { value: "feb_mar", label: "Feb/Mar" }, { value: "jan", label: "January" }, { value: "test", label: "School test" }],
  national: [{ value: "annual", label: "Board exam" }, { value: "test", label: "Test / pre-test" }, { value: "other", label: "Model test" }],
};
export const isNational = (l?: string | null) => l === "ssc" || l === "hsc";

/**
 * Grade from a percentage. SSC/HSC use the fixed national scale. For Cambridge/Edexcel the real thresholds change every
 * session, so a paper's own thresholds win; otherwise this is a labelled rough guide.
 */
const NATIONAL = [["A+", 80], ["A", 70], ["A−", 60], ["B", 50], ["C", 40], ["D", 33]] as const;
const BOARD = [["A*", 80], ["A", 70], ["B", 60], ["C", 50], ["D", 40], ["E", 30]] as const;
export function gradeOf(pct: number, level?: string | null, thresholds?: Record<string, number>, max?: number) {
  if (thresholds && max && Object.keys(thresholds).length) {
    const raw = (pct / 100) * max;
    const hit = Object.entries(thresholds).sort((a, b) => b[1] - a[1]).find(([, v]) => raw >= v);
    return { grade: hit?.[0] ?? "U", exact: true };
  }
  const scale = isNational(level) ? NATIONAL : BOARD;
  const hit = scale.find(([, v]) => pct >= v);
  return { grade: hit?.[0] ?? (isNational(level) ? "F" : "U"), exact: isNational(level) };
}

export const REVIEW_DAYS = [0, 1, 3, 7, 14, 30];
export const today = () => new Date().toISOString().slice(0, 10);
export const isDue = (n: { review_box: number; next_review: string | null }) => n.review_box > 0 && !!n.next_review && n.next_review <= today();
