init() { return { day: 11 }; }
extra(s) {
const C = { Maths: 'oklch(0.88 0.08 180)', Physics: 'oklch(0.82 0.09 295)', History: 'oklch(0.82 0.12 65)', English: 'oklch(0.72 0.17 350)', Biology: 'oklch(0.75 0.1 140)', Geography: 'oklch(0.78 0.1 240)' };
const TT = { 1: ['Maths', 'Physics', 'English', 'Geography'], 2: ['Physics', 'Biology', 'History', 'Maths'], 3: ['History', 'Maths', 'Biology', 'English'], 4: ['English', 'Physics', 'Geography', 'History'], 5: ['Maths', 'Physics', 'English', 'Biology'] };
const DUE = { 3: [['Maths ex 3A', 'Maths', 'Homework']], 9: [['Biology cell diagram', 'Biology', 'Homework']], 12: [['Physics worksheet Q1–6', 'Physics', 'Homework'], ['Maths ex 4B, q1–12', 'Maths', 'Homework']], 15: [['History paragraph, source B', 'History', 'Homework'], ['French vocab, p. 42', 'English', 'Test']], 16: [['Physics mid-term', 'Physics', 'Test']], 18: [['Maths algebra test', 'Maths', 'Test']], 19: [['English essay draft', 'English', 'Homework']] };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const days = [];
for (let n = 1; n <= 21; n++) {
  const wd = n % 7; // 1 Dec 2025 grid starts Monday: n=1 Mon ... n=7 Sun
  const dow = wd === 0 ? 0 : wd;
  const we = dow === 6 || dow === 0;
  const due = DUE[n] || [];
  days.push({ n, label: DOW[dow] + ' ' + n + ' December, ' + due.length + ' due', cls: (n === s.day ? 'sel' : '') + (we ? ' we' : ''),
    dots: due.map((d) => d[2] === 'Test' ? 'oklch(0.72 0.17 25)' : 'oklch(0.82 0.12 65)'), pick: () => this.setState({ day: n }) });
}
const n = s.day, wd = n % 7, dow = wd === 0 ? 0 : wd;
const cls = (TT[dow] || []).map((name, i) => ({ name, p: i + 1, color: C[name] }));
const due = (DUE[n] || []).map((d) => ({ title: d[0], kind: d[2], color: d[2] === 'Test' ? 'oklch(0.72 0.17 25)' : C[d[1]] }));
return { days, selKey: 'd' + n, selTitle: DOW[dow] + ' ' + n + ' December' + (n === 11 ? ' · today' : ''), selCount: cls.length + ' classes · ' + due.length + ' due',
  selClasses: cls, selHasClasses: cls.length > 0, selNoClasses: cls.length === 0, selDue: due, selNoDue: due.length === 0 };
}
