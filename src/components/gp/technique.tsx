"use client";
import { useMemo, useState } from "react";

/**
 * Exam technique for senior students (O/A Level, IGCSE).
 * Research: candidates lose easy marks by not answering what the command word asks, and by not matching the marks.
 * Question decoder + command-word trainer. Plain rules, no AI. Meanings are written in our own words.
 */
type Word = { word: string; means: string; how: string; depth: 1 | 2 | 3 };
export const COMMAND_WORDS: Word[] = [
  { word: "state", means: "Give a short fact or answer, no reasons needed.", how: "One clear point per mark. No explanation.", depth: 1 },
  { word: "give", means: "Write down an answer, usually short, from what you know or from the source.", how: "Short answers. Match the number asked for.", depth: 1 },
  { word: "identify", means: "Pick out or name something, often from a diagram, graph or text.", how: "Name it exactly. No reasons.", depth: 1 },
  { word: "define", means: "Give the exact meaning of a term.", how: "Use the precise textbook wording; add a unit or example if it helps.", depth: 1 },
  { word: "calculate", means: "Work out a number using the information given.", how: "Show the formula, the substitution and the answer with its unit.", depth: 2 },
  { word: "outline", means: "Give the main points briefly.", how: "The key points in order, without much detail.", depth: 2 },
  { word: "describe", means: "Say what something is like or what happens, in detail.", how: "What, where, how much. Use data or features. No 'why'.", depth: 2 },
  { word: "show", means: "Prove that a given result is true, step by step.", how: "Every step written out. You already know the answer, so the working is the marks.", depth: 2 },
  { word: "sketch", means: "Draw the general shape, not to scale.", how: "Correct shape, labelled axes and key points.", depth: 2 },
  { word: "compare", means: "Say how two things are similar and different.", how: "Use linking words: 'whereas', 'both', 'however'. Talk about both every time.", depth: 2 },
  { word: "explain", means: "Say why or how something happens, with reasons.", how: "Point + because + so. Each mark usually needs a reason, not just a fact.", depth: 3 },
  { word: "suggest", means: "Use what you know to give a sensible idea, even for something new.", how: "Apply your knowledge to the situation; several possible answers can score.", depth: 3 },
  { word: "predict", means: "Say what will happen, based on a pattern or evidence.", how: "Give the outcome, then the reason from the data.", depth: 3 },
  { word: "analyse", means: "Break something down and show how the parts link.", how: "Pick out the key parts and explain the connections or effects.", depth: 3 },
  { word: "discuss", means: "Look at a topic from different sides.", how: "Points for and against, each explained, and a short conclusion.", depth: 3 },
  { word: "justify", means: "Back up a decision or conclusion with evidence.", how: "State the choice, then give reasons and evidence for it.", depth: 3 },
  { word: "assess", means: "Weigh up how important or successful something is.", how: "Strengths and weaknesses, then a judgement on balance.", depth: 3 },
  { word: "evaluate", means: "Judge how good, useful or true something is, from both sides.", how: "Both sides with evidence, then a clear, reasoned final judgement.", depth: 3 },
];
const DEPTH = ["", "Recall: short and exact", "Apply: work it out or describe", "Reason: explain, weigh up and judge"];

/** Find the command word and the marks in a pasted exam question. */
function decode(q: string) {
  const text = q.toLowerCase();
  const found = COMMAND_WORDS.map((w) => ({ w, at: text.search(new RegExp(`\\b${w.word}(s|d)?\\b`)) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at);
  const m = q.match(/\[(\d{1,2})\]|\((\d{1,2})\s*marks?\)|(\d{1,2})\s*marks?\b/i);
  const marks = m ? Number(m[1] ?? m[2] ?? m[3]) : null;
  return { words: found.map((x) => x.w), marks };
}

export function Technique() {
  const [q, setQ] = useState("");
  const d = useMemo(() => decode(q), [q]);
  const main = d.words[0];
  return (
    <div className="st" style={{ gap: 12 }}>
      <div className="g a start">
      <section className="c7 t" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 22 }}>Question decoder</h2>
        <p className="sm dm">Paste or type an exam question. GrindPal finds the command word and the marks, and tells you what a full-mark answer needs. No AI: plain rules.</p>
        <textarea className="in" style={{ minHeight: 96, padding: "10px 14px", resize: "vertical" }} maxLength={1200} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Explain why the rate of reaction increases with temperature. [3]" aria-label="Exam question" />
        {q.trim() && (
          <div className="t tq-out" aria-live="polite">
            {main ? (
              <>
                <div className="g" style={{ gap: 8 }}>
                  <div className="c4 t" style={{ gap: 2, background: "var(--lav)", color: "var(--ink)", border: 0 }}><span className="sm">Command word</span><b className="big" style={{ fontSize: 26, textTransform: "capitalize" }}>{main.word}</b></div>
                  <div className="c4 t" style={{ gap: 2, background: "var(--raised)", border: 0 }}><span className="sm dm">Marks</span><b className="big" style={{ fontSize: 26 }}>{d.marks ?? "–"}</b></div>
                  <div className="c4 t" style={{ gap: 2, background: "var(--raised)", border: 0 }}><span className="sm dm">Spend about</span><b className="big" style={{ fontSize: 26 }}>{d.marks !== null ? `${d.marks} min` : "–"}</b></div>
                </div>
                <span className="tag" style={{ alignSelf: "flex-start" }}>{DEPTH[main.depth]}</span>
                <p><b>It wants:</b> {main.means}</p>
                <p><b>How to answer:</b> {main.how}</p>
                {d.marks !== null && (
                  <p className="sm dm">
                    <b>Marks:</b> aim for {main.depth === 3 ? `${Math.ceil(d.marks / 2)} explained points (point + reason), or more` : `${d.marks} separate point${d.marks === 1 ? "" : "s"}`}. A common rule of thumb is about a minute per mark, so spend roughly {d.marks} minute{d.marks === 1 ? "" : "s"}.
                  </p>
                )}
                {d.words.length > 1 && <p className="sm dm">Also asks you to: {d.words.slice(1).map((w) => w.word).join(", ")}. Answer every part.</p>}
              </>
            ) : (
              <p className="sm dm">No command word found. Look for the instruction verb (state, describe, explain, evaluate…). If there isn&apos;t one, treat it as &ldquo;state&rdquo; and keep it short.</p>
            )}
          </div>
        )}
      </section>
      <div className="c5"><Trainer /></div>
      </div>
      <section className="t">
        <h2>All {COMMAND_WORDS.length} command words</h2>
        <div className="st" style={{ gap: 10 }}>
          {[1, 2, 3].map((dep) => (
            <div key={dep} className="st" style={{ gap: 6 }}>
              <span className="lb">{DEPTH[dep]}</span>
              <div className="g" style={{ gap: 8 }}>
                {COMMAND_WORDS.filter((w) => w.depth === dep).map((w) => (
                  <div key={w.word} className="c4 row st" style={{ alignItems: "flex-start", minHeight: 0, padding: 12, gap: 2 }}>
                    <b style={{ textTransform: "capitalize" }}>{w.word}</b>
                    <span className="sm">{w.means}</span>
                    <span className="sm dm">{w.how}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="sm dm">Meanings are a general guide in our own words. Your board&apos;s official command-word list is the final say.</p>
      </section>
    </div>
  );
}

/** Match the command word to what it asks. Rounds of 5, three choices each. */
function Trainer() {
  const [seed, setSeed] = useState(0);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const round = useMemo(() => {
    // Deterministic shuffle per round (no Math.random during render).
    const order = COMMAND_WORDS.map((w, k) => ({ w, k: (k * 7 + seed * 11) % COMMAND_WORDS.length })).sort((a, b) => a.k - b.k).map((x) => x.w);
    return order.slice(0, 5).map((w, n) => {
      const others = order.filter((x) => x.word !== w.word && x.depth !== w.depth).slice(n, n + 2);
      const opts = [w, ...others];
      const rot = (n + seed) % 3;
      return { w, opts: [...opts.slice(rot), ...opts.slice(0, rot)] };
    });
  }, [seed]);
  const cur = round[i];
  const done = i >= round.length;
  const choose = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    if (cur.opts[k].word === cur.w.word) setScore((s) => s + 1);
  };
  return (
    <section className="t">
      <div className="fx sp"><h2>Command-word trainer</h2><span className="tag">{done ? "done" : `${i + 1} of ${round.length}`}</span></div>
      {done ? (
        <div className="st" style={{ gap: 8 }}>
          <b style={{ fontSize: 20 }}>{score} of {round.length}</b>
          <p className="sm dm">{score === round.length ? "Spot on. You know what each word wants." : "Check the ones you missed in the list below, then try another round."}</p>
          <button type="button" className="btn" style={{ alignSelf: "flex-start" }} onClick={() => (setSeed(seed + 1), setI(0), setScore(0), setPicked(null))}>Another round</button>
        </div>
      ) : (
        <>
          <p>What does <b className="tq-word" style={{ fontSize: 18 }}>{cur.w.word}</b> ask you to do?</p>
          <div className="st" style={{ gap: 6 }}>
            {cur.opts.map((o, k) => (
              <button key={o.word} type="button" className="tq-opt" data-right={picked !== null && o.word === cur.w.word ? "" : undefined} data-wrong={picked === k && o.word !== cur.w.word ? "" : undefined} disabled={picked !== null} onClick={() => choose(k)}>
                {o.means}
              </button>
            ))}
          </div>
          {picked !== null && (
            <div className="fx sp">
              <span className="sm dm">{cur.w.how}</span>
              <button type="button" className="btn pri" onClick={() => (setI(i + 1), setPicked(null))}>Next</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
