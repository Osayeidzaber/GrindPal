/**
 * Bayesian Knowledge Tracing (Corbett & Anderson, 1994). Each chapter is a hidden skill: known or not.
 * Every answered question is a noisy observation of it; after each one the probability of "known" is
 * updated by Bayes' rule, then the student may learn it (transition) before the next question.
 */
export type BktParams = { init: number; learn: number; slip: number; guess: number };

/** pL0 prior, pT learn rate, pS slip (knew it, answered wrong), pG guess (didn't know, got it right: 4-option MCQ). */
export const BKT: BktParams = { init: 0.3, learn: 0.15, slip: 0.1, guess: 0.25 };

/** One chronological piece of evidence: `correct` and `wrong` answers on this chapter, from one test or paper. */
export type Evidence = { at: string; correct: number; wrong: number };

export function bktStep(pKnown: number, correct: boolean, p: BktParams = BKT): number {
  const posterior = correct
    ? (pKnown * (1 - p.slip)) / (pKnown * (1 - p.slip) + (1 - pKnown) * p.guess)
    : (pKnown * p.slip) / (pKnown * p.slip + (1 - pKnown) * (1 - p.guess));
  return posterior + (1 - posterior) * p.learn;
}

/** P(known) after all evidence, oldest first. Within one test the right and wrong answers are interleaved evenly. */
export function bktMastery(evidence: Evidence[], p: BktParams = BKT): number | null {
  if (!evidence.some((e) => e.correct + e.wrong > 0)) return null;
  let pL = p.init;
  for (const e of [...evidence].sort((a, b) => a.at.localeCompare(b.at))) {
    const n = e.correct + e.wrong;
    let c = 0;
    for (let i = 1; i <= n; i++) {
      const right = Math.round((i * e.correct) / n) > c;
      if (right) c++;
      pL = bktStep(pL, right, p);
    }
  }
  return pL;
}
