"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { letterGrade, predictNext, weightedAverage } from "@/lib/grade-math";

type Mark = { percent: number; weight: number };

/**
 * What-if: drag "my next mark" and see the current grade, the trend prediction and the target gap update live.
 * Same maths as the Progress API, run in the browser. No AI, nothing saved.
 */
export function WhatIf({ marks, target, color }: { marks: Mark[]; target: number | null; color: string }) {
  const last = marks.at(-1)?.percent ?? 60;
  const [next, setNext] = useState(Math.round(last));
  const [weight, setWeight] = useState(1);

  const now = weightedAverage(marks)!;
  const after = weightedAverage([...marks, { percent: next, weight }])!;
  const predicted = predictNext([...marks.map((m) => m.percent), next]);
  const delta = Math.round((after - now) * 10) / 10;
  const hits = target !== null && after >= target;

  return (
    <div className="wi">
      <div className="wi-head">
        <b>What if my next mark is…</b>
        <motion.span key={next} className="wi-val" initial={{ scale: 0.9, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }}>{next}%</motion.span>
      </div>
      <input type="range" min={0} max={100} value={next} onChange={(e) => setNext(Number(e.target.value))} className="wi-range" style={{ "--c": color, "--p": `${next}%` } as React.CSSProperties} aria-label="Next mark in percent" />
      <div className="wi-weight" role="group" aria-label="How much it counts">
        {[{ w: 1, l: "Normal test" }, { w: 2, l: "Big test (×2)" }, { w: 3, l: "Exam (×3)" }].map((o) => (
          <button key={o.w} type="button" aria-pressed={weight === o.w} onClick={() => setWeight(o.w)}>{o.l}</button>
        ))}
      </div>
      <div className="wi-out">
        <div><span className="gp-dim">Grade would be</span><b>{letterGrade(after)}</b><small className={delta >= 0 ? "wi-up" : "wi-down"}>{Math.round(after)}% ({delta >= 0 ? "+" : ""}{delta})</small></div>
        <div><span className="gp-dim">Trend after that</span><b>{predicted === null ? "–" : letterGrade(predicted)}</b><small className="gp-dim">{predicted === null ? "needs 2 marks" : `${Math.round(predicted)}% next`}</small></div>
        {target !== null && <div><span className="gp-dim">Target {target}%</span><b className={hits ? "wi-up" : undefined}>{hits ? "Hit" : "Not yet"}</b><small className="gp-dim">{hits ? "you'd be on target" : `${Math.round(target - after)}% short`}</small></div>}
      </div>
    </div>
  );
}
