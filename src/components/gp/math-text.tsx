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

/** Light markdown the AI sometimes writes: **bold**, *italic*, `code`, and "- " / "* " bullets at line starts. */
function inline(text: string, key: string | number) {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`|(?<![\w*])\*[^*\s][^*\n]*\*(?!\w))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const plain = (t: string) => t.replace(/^[ \t]*[-*•][ \t]+/gm, "• ").replace(/^#{1,4}\s+/gm, "");
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(plain(text.slice(last, m.index)));
    const t = m[0];
    out.push(t.startsWith("**") ? <b key={`${key}-${m.index}`}>{t.slice(2, -2)}</b> : t.startsWith("`") ? <code key={`${key}-${m.index}`}>{t.slice(1, -1)}</code> : <i key={`${key}-${m.index}`}>{t.slice(1, -1)}</i>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(plain(text.slice(last)));
  return <Fragment key={key}>{out}</Fragment>;
}

/** Text that may contain maths ($…$, \(…\), \[…\] or bare \frac{}{}): renders the maths with KaTeX, the rest as text. */
export function MathText({ children }: { children: string | null | undefined }) {
  const s = children ?? "";
  const parts = useMemo(() => (s.includes("\\") || s.includes("$") ? splitMath(s) : null), [s]);
  if (!parts) return inline(s, "t");
  return (
    <>
      {parts.map((p, i) => {
        if (!p.math) return inline(p.text, i);
        const html = render(p.tex, p.block);
        // KaTeX output is generated markup from escaped input (trust: false), never the raw string.
        return html ? <span key={i} className={p.block ? "gp-math block" : "gp-math"} dangerouslySetInnerHTML={{ __html: html }} /> : <Fragment key={i}>{p.tex}</Fragment>;
      })}
    </>
  );
}
