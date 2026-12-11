init() { return { st: 0, role: 0, cur: 0, tt: 0, rows: 4, read: false, vibe: 1 }; }
extra(s) {
const P = { icon: '/_blob/0d7b82251c22b141b7bc15f6940b3ab0', grind: '/_blob/627984ba6f858787a062d8d664d0b739', focus: '/_blob/c347a48925b89dbcb5ec34b5f7c2dbd2', done: '/_blob/134ca3e23d3eb7cc5e6b8a9263551104', think: '/_blob/0a21770a53b0dd6ea463aee2c057e39f', sleepy: '/_blob/7cfe418be738f1c1bf684de368c00549' };
const SAY = ['Hi, I’m Pal. Let’s make your study space.', 'Which exams are you working towards?', 'Show me your week. I’ll work out due dates.', 'Tell me tonight’s homework. Messy is fine.', 'How should I talk to you?', 'Nice. Tonight’s plan is ready!'];
const PALS = [P.icon, P.think, P.focus, P.grind, P.icon, P.done];
const go = (n) => this.setState({ st: Math.max(0, Math.min(5, n)) });
const pickN = (key, n) => () => this.setState({ [key]: n });
const sel = (a, b) => (a === b ? 'sel' : '');
const TT = [['Maths', 'Mon', '08:30'], ['Physics', 'Mon', '10:00'], ['Geography', 'Mon', '13:00'], ['Physics', 'Tue', '08:30'], ['Maths', 'Tue', '11:00'], ['Geography', 'Wed', '08:30']];
const vals = { say: SAY[s.st], pal: PALS[s.st], palCls: s.st % 2 ? 'pal-a' : 'pal-b', stepCls: s.st % 2 ? 'b' : '', num: s.st + 1,
 bar: [0, 1, 2, 3, 4, 5].map((i) => (i <= s.st ? 'on' : '')),
 next: () => go(s.st + 1), back: () => go(s.st - 1), skip: () => go(5), noBack: s.st === 0, notLast: s.st < 5,
 nextLabel: s.st === 0 ? 'Create account' : s.st === 4 ? 'Finish' : 'Continue',
 roles: [['🎒', 'Student', 'Plan tonight, keep a streak'], ['🏡', 'Parent', 'See effort, not the diary'], ['🍎', 'Teacher', 'Follow your class']].map((r, i) => ({ e: r[0], n: r[1], d: r[2], cls: sel(i, s.role), pick: pickN('role', i) })),
 curr: [['Cambridge', 'IGCSE, O Level, A Level'], ['Pearson Edexcel', 'International GCSE, IAL'], ['National (SSC / HSC)', 'Bangla or English version'], ['IB', 'MYP, Diploma'], ['Something else', 'Any other system'], ['Not sure yet', 'Choose later in Settings']].map((c, i) => ({ n: c[0], d: c[1], cls: sel(i, s.cur), pick: pickN('cur', i) })),
 ttIdle: s.tt === 0, ttBusy: s.tt === 1, ttDone: s.tt === 2,
 doScan: () => { this.setState({ tt: 1 }); setTimeout(() => this.setState({ tt: 2 }), 1600); },
 tt: TT.slice(0, s.rows).map((r, i) => ({ s: r[0], d: r[1], t: r[2], del: () => this.setState({ rows: Math.max(1, this.state.rows - 1) }) })),
 addRow: () => this.setState({ rows: Math.min(6, this.state.rows + 1) }),
 doRead: () => this.setState({ read: true }), readDone: s.read || s.st === 5,
 tasks: [['Maths ex 4B, q1–12', 'Wed', 'var(--mint)'], ['Physics worksheet', 'Thu', 'var(--lav)'], ['History paragraph', 'next lesson', 'var(--or)']].map((t) => ({ t: t[0], d: t[1], c: t[2] })),
 vibes: [['Formal', 'Clear and calm', P.focus], ['Fun', 'Friendly, a bit of banter', P.icon], ['Brainrot', 'Chaotic good. You asked.', P.grind]].map((v, i) => ({ n: v[0], d: v[1], img: v[2], cls: sel(i, s.vibe), pick: pickN('vibe', i) })) };
for (let i = 0; i < 6; i++) vals['s' + i] = s.st === i;
return vals;
}
