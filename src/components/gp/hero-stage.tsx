"use client";

import { useState, type MouseEvent } from "react";
import RubberSegment from "@/components/rb/RubberSegment";
import { Pal, type PalState } from "./pal";
import { StageHeat } from "./landing-fx";
import { useSpark } from "./motion";

type ScenarioKey = "normal" | "exam" | "messy";

type DemoTask = {
  id: string;
  title: string;
  meta: string;
  minutes: number;
  diaryIndex: number;
  flagged?: { prompt: string; fixedTitle: string; fixedMeta: string };
};

type Scenario = {
  label: string;
  day: string;
  diary: { text: string; smudge?: boolean }[];
  tasks: DemoTask[];
  defaultDone: string[];
  footnote?: string;
};

const SCENARIOS: Record<ScenarioKey, Scenario> = {
  normal: {
    label: "Normal night",
    day: "Tue 9",
    diary: [
      { text: "Maths — ex 4B q1-12" },
      { text: "Physics w/sheet due next lesson" },
      { text: "Hist — 1 para source B" },
      { text: "Bio — label cell diag" },
    ],
    defaultDone: ["m1"],
    tasks: [
      { id: "m1", title: "Maths ex 4B, q1–12", meta: "Due Wed", minutes: 25, diaryIndex: 0 },
      { id: "p1", title: "Physics worksheet", meta: "Due Thu · matched Thu P2", minutes: 20, diaryIndex: 1 },
      { id: "h1", title: "History paragraph, source B", meta: "Due Wed", minutes: 15, diaryIndex: 2 },
      { id: "b1", title: "Biology cell diagram", meta: "Due Fri", minutes: 10, diaryIndex: 3 },
    ],
  },
  exam: {
    label: "Exam crunch",
    day: "Thu 11",
    diary: [
      { text: "CHEM TEST FRI!! ch 5+6" },
      { text: "Chem — redo mole eqns" },
      { text: "Maths sheet due Mon" },
      { text: "Eng — ch 8 notes next wk" },
    ],
    defaultDone: [],
    tasks: [
      { id: "c1", title: "Chem ch 5–6 practice test", meta: "Test Fri · weak topics first", minutes: 20, diaryIndex: 0 },
      { id: "c2", title: "12 due Chem flashcards", meta: "Ions & bonding · spaced review", minutes: 10, diaryIndex: 0 },
      { id: "c3", title: "Redo missed mole equations", meta: "From Tuesday's quiz", minutes: 15, diaryIndex: 1 },
    ],
    footnote: "Moved Monday Maths & English to the weekend so tonight stays 45m.",
  },
  messy: {
    label: "Messy page",
    day: "Wed 10",
    diary: [
      { text: "Geog — river profile q1-5" },
      { text: "French vocab u4 test Tue" },
      { text: "Eng — read ch 7 + ???", smudge: true },
    ],
    defaultDone: [],
    tasks: [
      { id: "g1", title: "Geography river profile, q1–5", meta: "Due Fri · matched Fri P1", minutes: 20, diaryIndex: 0 },
      { id: "f1", title: "French unit 4 flashcards", meta: "Test Tue · 15 cards", minutes: 10, diaryIndex: 1 },
      {
        id: "e1",
        title: "English, read ch 7 +",
        meta: "couldn't read smudge — tap to fix",
        minutes: 15,
        diaryIndex: 2,
        flagged: {
          prompt: '+ "2 quotes"',
          fixedTitle: "English: read ch 7 + 2 quotes",
          fixedMeta: "Confirmed · Due Thu",
        },
      },
    ],
  },
};

const OPTIONS: { value: ScenarioKey; label: string }[] = [
  { value: "normal", label: "Normal night" },
  { value: "exam", label: "Exam crunch" },
  { value: "messy", label: "Messy page" },
];

function getPalReaction(
  key: ScenarioKey,
  leftCount: number,
  leftMin: number,
  hasUnfixed: boolean,
  justFixed: boolean,
): { state: PalState; line: string } {
  if (leftCount === 0 && !hasUnfixed) {
    return {
      state: "celebrate",
      line:
        key === "exam"
          ? "Ready for tomorrow's Chem test. Get some sleep!"
          : "Tonight's list is cleared! Bag's ready for tomorrow.",
    };
  }
  if (key === "messy") {
    if (hasUnfixed) {
      return {
        state: "thinking",
        line: "Read 2 tasks, flagged 1 smudge. Tap to fix it—Pal never guesses.",
      };
    }
    if (justFixed && leftCount > 1) {
      return {
        state: "proud",
        line: `Fixed in one tap! ${leftMin}m left, and the photo's already deleted.`,
      };
    }
  }
  if (key === "exam") {
    if (leftCount === 3) {
      return {
        state: "panic",
        line: "Chem test tomorrow! Cleared Monday's homework out of tonight.",
      };
    }
    return {
      state: "focus",
      line: `Locked in—${leftMin}m of Chem revision left.`,
    };
  }
  if (leftCount === 1) {
    return {
      state: "hyped",
      line: `One task left (${leftMin}m). Almost free for the evening!`,
    };
  }
  return {
    state: "grind",
    line: `${leftMin}m left tonight. Tap a task as you finish it.`,
  };
}

export function HeroStage() {
  const [scenarioKey, setScenarioKey] = useState<ScenarioKey>("normal");
  const [doneByScenario, setDoneByScenario] = useState<Record<ScenarioKey, string[]>>({
    normal: SCENARIOS.normal.defaultDone,
    exam: SCENARIOS.exam.defaultDone,
    messy: SCENARIOS.messy.defaultDone,
  });
  const [fixedMessy, setFixedMessy] = useState(false);
  const [hoveredDiary, setHoveredDiary] = useState<number | null>(null);
  const spark = useSpark();

  const scenario = SCENARIOS[scenarioKey];
  const doneIds = doneByScenario[scenarioKey];

  const totalMin = scenario.tasks.reduce((sum, t) => sum + t.minutes, 0);
  const doneMin = scenario.tasks
    .filter((t) => doneIds.includes(t.id))
    .reduce((sum, t) => sum + t.minutes, 0);
  const leftMin = Math.max(0, totalMin - doneMin);
  const hasUnfixed = scenarioKey === "messy" && !fixedMessy;
  const leftCount = scenario.tasks.filter((t) => !doneIds.includes(t.id)).length;
  const pct = totalMin > 0 ? Math.round((doneMin / totalMin) * 100) : 0;

  const pal = getPalReaction(scenarioKey, leftCount, leftMin, hasUnfixed, fixedMessy);

  const toggleTask = (task: DemoTask, e: MouseEvent<HTMLButtonElement>) => {
    if (task.flagged && scenarioKey === "messy" && !fixedMessy) {
      setFixedMessy(true);
      const tickEl = e.currentTarget.querySelector<HTMLElement>(".lp-tick");
      spark(tickEl ?? e.currentTarget, "var(--orange)");
      return;
    }
    const isDone = doneIds.includes(task.id);
    if (!isDone) {
      const tickEl = e.currentTarget.querySelector<HTMLElement>(".lp-tick");
      spark(tickEl ?? e.currentTarget, "var(--mint)");
    }
    setDoneByScenario((prev) => ({
      ...prev,
      [scenarioKey]: isDone
        ? prev[scenarioKey].filter((id) => id !== task.id)
        : [...prev[scenarioKey], task.id],
    }));
  };

  const resetCurrent = () => {
    setDoneByScenario((prev) => ({ ...prev, [scenarioKey]: [] }));
    if (scenarioKey === "messy") setFixedMessy(false);
  };

  return (
    <div className="lp-stage" role="region" aria-label="Interactive diary to tonight's plan demo">
      <StageHeat />

      <div className="lp-stage-top">
        <RubberSegment
          aria-label="Choose a sample school evening"
          size="sm"
          items={OPTIONS}
          value={scenarioKey}
          onChange={(val) => {
            setScenarioKey(val as ScenarioKey);
            setHoveredDiary(null);
          }}
          trackColor="rgba(16, 10, 28, 0.58)"
          thumbColor="#ffffff"
          textColor="rgba(255, 255, 255, 0.76)"
          activeTextColor="#15101b"
          radius={999}
          draggable
        />
      </div>

      <div className="lp-stage-mid">
        <div className="lp-diary" aria-label={`Sample diary page for ${scenario.day}`}>
          <span className="lp-diary-day">{scenario.day} · Diary</span>
          {scenario.diary.map((line, idx) => (
            <p
              key={line.text}
              className={line.smudge && !fixedMessy ? "lp-smudge" : undefined}
              data-hi={hoveredDiary === idx ? "" : undefined}
            >
              {line.smudge && fixedMessy ? "Eng — read ch 7 + 2 quotes" : line.text}
            </p>
          ))}
          <span className="lp-scan" aria-hidden="true" />
        </div>

        <span className="lp-arrow" aria-hidden="true">→</span>

        <div className="lp-plan lp-plan-live">
          <div className="lp-plan-head">
            <b>Tonight&apos;s plan</b>
            {leftCount === 0 && !hasUnfixed ? (
              <button type="button" className="lp-plan-reset" onClick={resetCurrent}>
                Done ✓ · Replay
              </button>
            ) : (
              <span className="lp-plan-left">{leftMin}m left</span>
            )}
          </div>

          <div className="lp-plan-prog" aria-hidden="true">
            <i style={{ width: `${pct}%` }} />
          </div>

          <ul>
            {scenario.tasks.map((task) => {
              const unfixed = Boolean(task.flagged && scenarioKey === "messy" && !fixedMessy);
              const isDone = !unfixed && doneIds.includes(task.id);
              const title =
                task.flagged && fixedMessy ? task.flagged.fixedTitle : task.title;
              const meta =
                task.flagged && fixedMessy ? task.flagged.fixedMeta : task.meta;

              return (
                <li key={task.id}>
                  <button
                    type="button"
                    className={`lp-task-btn${unfixed ? " lp-flag" : ""}`}
                    aria-pressed={unfixed ? undefined : isDone}
                    onClick={(e) => toggleTask(task, e)}
                    onPointerEnter={() => setHoveredDiary(task.diaryIndex)}
                    onPointerLeave={() => setHoveredDiary(null)}
                    onFocus={() => setHoveredDiary(task.diaryIndex)}
                    onBlur={() => setHoveredDiary(null)}
                  >
                    <span className="lp-tick" data-on={isDone ? "" : undefined} aria-hidden="true">
                      {unfixed ? "?" : null}
                    </span>
                    <span className="lp-task-body">
                      <span className="lp-task-title gp-strike" data-done={isDone ? "true" : undefined}>
                        {title}
                      </span>
                      {unfixed && task.flagged ? (
                        <span className="lp-fix-row">
                          <i>{meta}</i>
                          <span className="lp-fix-pill">Fix: {task.flagged.prompt}</span>
                        </span>
                      ) : (
                        <em>
                          {meta} · {task.minutes}m
                        </em>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {scenario.footnote && <p className="lp-plan-foot">{scenario.footnote}</p>}
        </div>
      </div>

      <div className="lp-pal-bar">
        <div className="lp-pal-avatar">
          <Pal state={pal.state} size={72} />
        </div>
        <div className="lp-bubble" aria-live="polite">
          <span className="lp-bubble-tag">
            Pal · {leftCount === 0 && !hasUnfixed ? "all clear" : scenarioKey === "exam" && leftCount === 3 ? "exam mode" : scenarioKey === "messy" && hasUnfixed ? "needs 1 check" : "tonight's coach"}
          </span>
          <p>{pal.line}</p>
        </div>
      </div>
    </div>
  );
}
