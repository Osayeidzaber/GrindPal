/** Split study text into plain text and maths: $…$, $$…$$, \(…\), \[…\], and bare LaTeX like \frac{1}{2}. */
type Part = { math: false; text: string } | { math: true; tex: string; block: boolean };

/** Read one `{...}` group (balanced) starting at s[i] === "{"; returns the end index (exclusive) or -1. */
function group(s: string, i: number) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "{") depth++;
    else if (s[j] === "}" && --depth === 0) return j + 1;
  }
  return -1;
}

/**
 * A run of bare LaTeX the AI wrote without $ signs, e.g. "\frac{1}{2}", "x^{2}", "3 \times 4".
 * Starts at a backslash command and takes its {groups}, ^/_ scripts, and simple maths between commands.
 */
function bareRun(s: string, i: number) {
  let j = i;
  let end = i;
  while (j < s.length) {
    if (s[j] === "\\" && /[a-zA-Z]/.test(s[j + 1] ?? "")) {
      j++;
      while (/[a-zA-Z]/.test(s[j] ?? "")) j++;
      while (s[j] === "{") {
        const g = group(s, j);
        if (g < 0) return end;
        j = g;
      }
      end = j;
    } else if ((s[j] === "^" || s[j] === "_") && /[A-Za-z0-9})]/.test(s[j - 1] ?? "")) {
      j++;
      if (s[j] === "{") {
        const g = group(s, j);
        if (g < 0) return end;
        j = g;
      } else j++;
      end = j;
    } else if (/[0-9a-zA-Z+\-=*/().,\s]/.test(s[j])) {
      // Plain maths between commands ("3 \times 4 = 12"): keep going only while another command follows soon.
      const rest = s.slice(j, j + 12);
      if (/^[0-9a-zA-Z+\-=*/().,\s]*\\[a-zA-Z]/.test(rest) || /^[ A-Za-z0-9]{0,3}[\^_]/.test(rest)) j++;
      else break;
    } else break;
  }
  return end;
}

export function splitMath(s: string): Part[] {
  const out: Part[] = [];
  let text = "";
  const flush = () => (text && out.push({ math: false, text }), (text = ""));
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const pairs: [string, string, boolean][] = [["$$", "$$", true], ["\\[", "\\]", true], ["\\(", "\\)", false], ["$", "$", false]];
    const hit = pairs.find(([open]) => s.startsWith(open, i));
    if (hit) {
      const [open, close, block] = hit;
      const j = s.indexOf(close, i + open.length);
      // "$5 and $10" is money, not maths: a single-$ span must not start/end on a space or hold a digit-only price.
      const inner = j > 0 ? s.slice(i + open.length, j) : "";
      const money = open === "$" && (!inner || /^\s|\s$/.test(inner) || /^\d+([.,]\d+)?$/.test(inner.trim()) || inner.length > 200);
      if (j > 0 && !money) {
        flush();
        out.push({ math: true, tex: inner, block });
        i = j + close.length;
        continue;
      }
    }
    if (c === "\\" && /[a-zA-Z]/.test(s[i + 1] ?? "")) {
      // Pull a little preceding maths ("x = ", "2") into the run so "x = \frac{1}{2}" renders as one piece.
      // e.g. "x = " or "3 " just before the command; a plain word ("Area is ") is left as text.
      const lead = /(?:^|(?<=\s))((?:[A-Za-z0-9.]{1,4}\s*[=+\-*/<>]\s*)*(?:\d+(?:\.\d+)?\s*)?)$/.exec(text)?.[1] ?? "";
      let end = bareRun(s, i);
      // An operator at the end ("3 \times") takes the next number or letter too ("3 \times 4").
      if (end > i && /(\\(times|div|cdot|pm|le|ge|neq|approx)|[=+\-])\s*$/.test(s.slice(i, end))) {
        const tail = /^\s*[A-Za-z0-9.]+/.exec(s.slice(end));
        if (tail) end += tail[0].length;
      }
      if (end > i) {
        text = text.slice(0, text.length - lead.length);
        flush();
        out.push({ math: true, tex: (lead + s.slice(i, end)).trim(), block: false });
        i = end;
        continue;
      }
    }
    text += c;
    i++;
  }
  flush();
  return out;
}

