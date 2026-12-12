/**
 * Pal's tips: a large hand-written library (rules, no AI), picked by the page the student is on
 * and the time of day. Each tip is one or two short sentences in Pal's voice: kind, specific, no nagging.
 */
export type TipArea =
  | "general" | "dashboard" | "tonight" | "work" | "diary" | "schedule" | "exams" | "study"
  | "learn" | "papers" | "focus" | "goals" | "progress" | "play" | "friends" | "settings" | "subjects";

export const TIPS: Record<TipArea, string[]> = {
  general: [
    "Start with ten minutes. Most of the hard part is starting.",
    "Phone in another room beats any focus app, me included.",
    "Water first. A tired brain is often just a thirsty one.",
    "Do the hardest subject while you're freshest, usually first.",
    "Stuck for five minutes? Write down exactly what you don't get. That's half the answer.",
    "Explaining it out loud to me counts as revision. Seriously.",
    "Small and often beats one huge cram. Every time.",
    "Sleep is when your brain files today's learning. Protect it.",
    "A messy start is still a start.",
    "If a task feels huge, the first step is too big. Make it smaller.",
    "Tick things off. Your brain likes seeing progress.",
    "Breaks are part of studying, not a reward for it.",
    "Same desk, same time each night makes starting easier.",
    "Try the two-minute rule: if it takes two minutes, do it now.",
    "Close the tabs you're not using. All of them.",
    "Music without lyrics helps some people focus. Test it on yourself.",
    "Wrong answers are useful. They show you exactly what to fix.",
    "Write the date and the goal at the top of the page before you start.",
    "Can't remember something? Guess first, then check. Guessing helps it stick.",
    "Mix subjects in one evening. Switching keeps your brain awake.",
    "Ask a teacher tomorrow is a perfectly good plan for tonight's question.",
    "Stretch between sessions. Shoulders down, look far away for 20 seconds.",
    "A walk after studying helps memory. A short one counts.",
    "Done is better than perfect for homework. Save perfect for exams.",
    "Being behind is normal. Pick one thing and catch up on that.",
    "You don't need motivation to start. You need a small first step.",
    "Highlighting feels like studying. Testing yourself actually is.",
    "Teach a friend one thing you learned today.",
    "Press ⌘K (or Ctrl K) to jump anywhere or ask me something.",
    "Snack ideas that won't crash you: fruit, nuts, yoghurt.",
  ],
  dashboard: [
    "The top card is your one next step. Start there.",
    "Today's goal has four steps. You don't have to do them all at once.",
    "Tap 'Why this?' to see why I picked a subject. It's rules, not guesses.",
    "Nothing from school today? Type it in 'Type it instead', it takes seconds.",
    "Your streak only needs ten minutes a day.",
    "The exam countdown turns pink when it's three days or less.",
    "Drag tonight's list to change the order. I'll remember it.",
    "Time per subject shows where your week went. Tap a subject to change its target.",
    "Heads up warns you about tomorrow before it's a problem.",
    "Pack your bag tonight from the timetable card. Mornings get easier.",
  ],
  tonight: [
    "One task on screen at a time. Ignore the rest for now.",
    "Too much tonight? Tap 'Lighten tonight' and I'll move what isn't due tomorrow.",
    "After each task there's a two-minute recall. It's the bit that makes it stick.",
    "Skipped a task? It's fine. It goes back in the list, not in the bin.",
    "Start with ten minutes and see how you feel.",
    "Do the one due tomorrow first, even if it's not the hardest.",
    "Finished early? Ten minutes of flashcards is a perfect filler.",
    "Revise tasks come from your exam plan. They're short on purpose.",
  ],
  work: [
    "Swipe a row right to tick it off, left to delete it.",
    "Overdue first, then due tomorrow. That order saves stress.",
    "Load per day shows heavy nights early. Start those tasks sooner.",
    "Add a test here and it turns into a revision plan automatically.",
    "Filter by subject when one class is piling up.",
    "Type 'Physics worksheet due Friday' and I work out the date.",
    "Big project? Split it into three tasks with their own dates.",
  ],
  diary: [
    "Flat page, good light, whole page in the frame. I read it better.",
    "I'll show you what I couldn't read. Fix those lines before saving.",
    "Abbreviations are fine. 'ex 4B q1-12' works.",
    "'Due next Physics' gets the date from your timetable.",
    "Nothing is saved until you check it. You're the boss here.",
    "A blurry photo? Retake it rather than fixing every line.",
    "Snap it on the bus home. Tonight's plan will be ready when you are.",
  ],
  schedule: [
    "The calendar dots are homework due that day.",
    "A free day is a great day to get ahead on a heavy one.",
    "Smooth my week spreads a heavy night over the days before it.",
    "Changed timetable? Rescan it in Settings, it takes a minute.",
    "Plan study blocks on lighter days, not the night before a test.",
  ],
  exams: [
    "Add the test as soon as you hear about it. More days means calmer revision.",
    "Pick the chapters it covers and I'll start with your weakest.",
    "Two weeks out: practise. Three days out: review mistakes. Night before: sleep.",
    "Past papers beat re-reading notes by a mile.",
    "Each exam gets its own revision plan. Open it from the list.",
    "Exam mode turns on by itself when a test is close.",
  ],
  study: [
    "Put each paper, note and topic under its subject. Everything connects from there.",
    "Upload a past paper and mark it. I'll show you which topics cost you marks.",
    "Weak topics come from your marks, not my guesses.",
    "Notes linked to a paper show up when you review that paper.",
    "The Revise tab mixes your weakest topics into one session.",
  ],
  learn: [
    "Flashcards come back right before you'd forget them.",
    "Hard mode gives you less time. Use it once Normal feels easy.",
    "Get one wrong? Good. It comes back sooner.",
    "Ten cards a day beats a hundred on Sunday.",
    "Teach Pal: explain a topic and I'll point out what's missing.",
    "Make cards from a note in one tap. Then edit the ones that feel off.",
    "Practice tests come from your own notes, so they match your class.",
    "Exam technique: read the command word first. 'Explain' and 'describe' aren't the same.",
  ],
  papers: [
    "Time yourself. Real exam timing is half the skill.",
    "Mark it straight after. You'll remember why you got things wrong.",
    "Write down the topic of every lost mark. That's your revision list.",
    "Mark schemes teach the exact words examiners want.",
    "Do the same paper again a week later. Watch the score go up.",
    "Start with the newest papers. They match the current syllabus best.",
  ],
  focus: [
    "25 minutes, then 5 off. Four rounds, then a longer break.",
    "Pick a task before you start, so the time counts towards it.",
    "Every minute counts, even if you stop early.",
    "Pause is fine. Leaving the page is fine. I keep the time.",
    "Write one line about what you got done. Future you will thank you.",
    "Tired? Try a shorter custom timer. 15 minutes still counts.",
    "Breaks don't count as study time, but they make the study time better.",
    "Full screen hides everything except the timer. That's on purpose.",
  ],
  goals: [
    "Make goals you control: 'study 5 hours', not 'get an A'.",
    "Weekly goals reset every Monday. A fresh start each week.",
    "Three goals at once is plenty.",
    "Goals fill up by themselves from your homework and focus time.",
  ],
  progress: [
    "The bars show minutes per day. Look for gaps, not for perfect.",
    "Predicted grades come from your marks. Add marks to make them sharper.",
    "Weekly Wrapped sums up your week. Share it if you're proud.",
    "One weak subject? Give it 20 minutes tomorrow, not 3 hours.",
    "Overdue going down matters more than hours going up.",
  ],
  play: [
    "Coins come from studying, never from paying.",
    "Each exam is a boss. Study that subject to damage it.",
    "Missions reset weekly. Collect rewards before Sunday.",
    "Badges show off habits, not talent.",
  ],
  friends: [
    "Study time with friends is about company, not competition.",
    "Share your friend code only with people you know.",
    "Friends see your study time, never your notes or homework.",
  ],
  settings: [
    "Large text and high contrast make long nights easier on your eyes.",
    "Reduce motion turns off sliding animations.",
    "Parents see time, homework and grades. Never your notes, chats or friends.",
    "Pick when homework time starts and I'll nudge you if tonight hasn't started.",
    "You can download all your data any time.",
    "You can turn my tips off here if they get in the way.",
  ],
  subjects: [
    "Give each subject a colour. It shows up everywhere.",
    "Set a weekly target per subject so I can spot neglected ones.",
    "Add your syllabus to a subject and I'll track each chapter.",
  ],
};

const TIME_TIPS: { from: number; to: number; tips: string[] }[] = [
  { from: 5, to: 9, tips: ["Morning revision? Ten flashcards before school is a great habit.", "Breakfast first. Brains run on it."] },
  { from: 15, to: 18, tips: ["Just home? A snack and 15 minutes off, then start.", "Snap today's diary now while you remember everything."] },
  { from: 21, to: 24, tips: ["Getting late. Wrap up the task you're on and plan the rest for tomorrow.", "Screens off 30 minutes before bed helps you fall asleep faster."] },
  { from: 0, to: 5, tips: ["It's really late. Sleep will help more than another hour now.", "Save it and go to bed. I'll keep your place."] },
];

export function areaFor(path: string): TipArea {
  const seg = path.split("/")[1] ?? "";
  const map: Record<string, TipArea> = { dashboard: "dashboard", tonight: "tonight", work: "work", diary: "diary", schedule: "schedule", exams: "exams", exam: "exams", study: "study", learn: "learn", papers: "papers", focus: "focus", goals: "goals", progress: "progress", play: "play", friends: "friends", settings: "settings", subjects: "subjects" };
  return map[seg] ?? "general";
}

/** A tip for this page: two in three from the page itself, otherwise general or time-of-day. Never the same one twice in a row. */
export function pickTip(path: string, hour: number, last?: string): string {
  const area = areaFor(path);
  const time = TIME_TIPS.find((t) => hour >= t.from && hour < t.to)?.tips ?? [];
  const r = Math.random();
  const pool = r < 0.66 && area !== "general" ? TIPS[area] : r < 0.85 && time.length ? time : TIPS.general;
  const options = pool.filter((t) => t !== last);
  return options[Math.floor(Math.random() * options.length)] ?? pool[0];
}

export const TIP_COUNT = Object.values(TIPS).reduce((n, l) => n + l.length, 0) + TIME_TIPS.reduce((n, t) => n + t.tips.length, 0);
