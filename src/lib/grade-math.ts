// Grade maths shared by the server (Progress API, parent/teacher view) and the What-if simulator in the browser.

export function letterGrade(percent: number): string {
  if (percent >= 90) return "A*";
  if (percent >= 80) return "A";
  if (percent >= 70) return "B";
  if (percent >= 60) return "C";
  if (percent >= 50) return "D";
  if (percent >= 40) return "E";
  return "U";
}

/** Least-squares line through (0, y0), (1, y1)…; returns the value predicted at x = n. */
export function predictNext(values: number[]): number | null {
  const n = values.length;
  if (n < 2) return null;
  const xMean = (n - 1) / 2;
  const yMean = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  values.forEach((y, x) => {
    num += (x - xMean) * (y - yMean);
    den += (x - xMean) ** 2;
  });
  const slope = den ? num / den : 0;
  return Math.max(0, Math.min(100, yMean + slope * (n - xMean)));
}

/** Weighted average of percents; null when there are no marks. */
export function weightedAverage(marks: { percent: number; weight: number }[]): number | null {
  const w = marks.reduce((s, m) => s + m.weight, 0);
  return w ? marks.reduce((s, m) => s + m.percent * m.weight, 0) / w : null;
}
