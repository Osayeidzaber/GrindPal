init() { return { sc: 0, flip: 0 }; }
extra(s) {
const C = { Maths: 'var(--mint)', Physics: 'var(--lav)', History: 'var(--or)', Biology: 'var(--pink)', English: 'var(--pink)' };
const S = [
 { label: 'Normal night', date: 'TUE 9 · DIARY', diary: ['Maths — ex 4B q1–12', 'Physics w/sheet', 'Hist — para source B', 'Bio — label cell diag'], plan: [['Maths ex 4B, q1–12', 'Due Wed · 25m', 'Maths'], ['Physics worksheet', 'Due Thu · 20m', 'Physics'], ['History paragraph', 'Due Wed · 15m', 'History'], ['Biology cell diagram', 'Due Fri · 10m', 'Biology']], total: '70m', coach: 'Start with Maths. 25 minutes, then a break.', pal: '/_blob/627984ba6f858787a062d8d664d0b739' },
 { label: 'Exam crunch', date: 'WED 10 · DIARY', diary: ['PHYSICS TEST FRI!!', 'revise waves + energy', 'Maths — none', 'Eng — read ch 3'], plan: [['Revise: Waves (weakest)', 'Test Fri · 30m', 'Physics'], ['Past paper 0625/42 Q3', 'Test Fri · 25m', 'Physics'], ['English ch 3', 'Due Thu · 15m', 'English']], total: '70m', coach: 'Test in 2 days. Weakest topic first.', pal: '/_blob/40cde104a9e3a13ec2606505f4eae471' },
 { label: 'Messy page', date: '?? · DIARY', diary: ['mths 4b??', 'phys — ask Sam', 'something hist', 'bio diag (fri?)'], plan: [['Maths ex 4B', 'Check: which questions?', 'Maths'], ['Biology diagram', 'Due Fri? · check', 'Biology'], ['History task', 'Couldn’t read: ask a friend', 'History']], total: '3 to check', coach: 'I flagged 3 lines to check before saving.', pal: '/_blob/0a21770a53b0dd6ea463aee2c057e39f' },
];
const c = S[s.sc];
return {
 tabs: S.map((x, i) => ({ label: x.label, on: i === s.sc, cls: i === s.sc ? 'on' : '', pick: () => this.setState({ sc: i, flip: this.state.flip + 1 }) })),
 diaryDate: c.date, diary: c.diary, total: c.total, coach: c.coach, palSrc: c.pal,
 plan: c.plan.map((p) => ({ t: p[0], m: p[1], c: C[p[2]] })),
 swapCls: s.flip % 2 ? 'swap-a' : 'swap-b'
};
}
