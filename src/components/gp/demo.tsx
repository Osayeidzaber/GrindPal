// The "diary in, plan out" demo used on the landing page and the login/signup screens.

export function DiaryPage() {
  return (
    <div className="lp-diary">
      <span className="lp-diary-day">Tue 9</span>
      <p>Maths — ex 4B q1-12</p>
      <p>Physics w/sheet due next lesson</p>
      <p>Chem TEST fri!! ch 5+6</p>
      <p className="lp-smudge">Eng — read ch 7 + ???</p>
      <span className="lp-scan" />
    </div>
  );
}

export function Plan({ title = "Tonight", confirm }: { title?: string; confirm?: boolean }) {
  return (
    <div className="lp-plan">
      <b>{title}</b>
      <ul>
        <li><span className="lp-tick" data-on /> Maths ex 4B, q1–12 <em>25 min</em></li>
        <li><span className="lp-tick" /> Physics worksheet <em>Due Thu</em></li>
        <li><span className="lp-tick" /> Revise Chem ch 5–6 <em>Test Fri</em></li>
        <li className="lp-flag"><span className="lp-tick" /> English, read ch 7 + <i>couldn&apos;t read this, check it</i></li>
      </ul>
      {confirm && <span className="lp-confirm">Add 3 · 1 needs checking</span>}
    </div>
  );
}

