"use client";
import katex from "katex";
import "katex/dist/katex.min.css";
import { Fragment, useMemo } from "react";
import { splitMath } from "@/lib/math-split";

function render(tex: string, block: boolean) {
  try {
    return katex.renderToString(tex, { displayMode: block, throwOnError: false, strict: "ignore", output: "htmlAndMathml", trust: false });
  } catch {
    return null;
  }
}

/** Text that may contain maths ($…$, \(…\), \[…\] or bare \frac{}{}): renders the maths with KaTeX, the rest as text. */
export function MathText({ children }: { children: string | null | undefined }) {
  const s = children ?? "";
  const parts = useMemo(() => (s.includes("\\") || s.includes("$") ? splitMath(s) : null), [s]);
  if (!parts) return <>{s}</>;
  return (
    <>
      {parts.map((p, i) => {
        if (!p.math) return <Fragment key={i}>{p.text}</Fragment>;
        const html = render(p.tex, p.block);
        // KaTeX output is generated markup from escaped input (trust: false), never the raw string.
        return html ? <span key={i} className={p.block ? "gp-math block" : "gp-math"} dangerouslySetInnerHTML={{ __html: html }} /> : <Fragment key={i}>{p.tex}</Fragment>;
      })}
    </>
  );
}
