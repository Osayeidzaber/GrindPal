// Pal's personalities: one mascot (Pal), four ways of coaching. Keys are stored on profiles.companion.
// Lines are picked by rules from the student's real situation: no AI call needed.

export type CompanionKey = "kai" | "mochi" | "volt" | "sora";
export type Vibe = "formal" | "fun" | "brainrot";
export type Mood = "hyped" | "proud" | "focused" | "worried" | "sleepy" | "welcome";

export const COMPANIONS: Record<CompanionKey, { name: string; species: string; style: string; perk: string; catchphrase: string }> = {
  kai: { name: "Pal", species: "Streak coach", style: "Quick, cheeky, keeps your streak alive", perk: "Streak keeper", catchphrase: "Ten minutes now beats an hour tomorrow." },
  mochi: { name: "Pal", species: "Calm tutor", style: "Patient, wise, loves a good flashcard", perk: "Flashcard sage", catchphrase: "One more card, then a break." },
  volt: { name: "Pal", species: "Hype coach", style: "Loud, loyal, cheers every win", perk: "Focus overclock", catchphrase: "Let's GO. Timer on, phone down." },
  sora: { name: "Pal", species: "Exam guide", style: "Gentle and steady, best before tests", perk: "Exam guardian", catchphrase: "Breathe. One step, then the next." },
};

type Lines = Record<Mood, Record<Vibe, string[]>>;

// {name} = student nickname · {n} = number · {subject} = subject · {boss} = boss name
const LINES: Lines = {
  welcome: {
    formal: ["Welcome back, {name}. Let's plan tonight.", "Good to see you, {name}. Start with your diary."],
    fun: ["Yo {name}! Drop today's diary and let's turn it into quests.", "{name} has entered the study space. Let's go!"],
    brainrot: ["{name} just spawned in. Diary first, then we cook.", "POV: {name} opened the app instead of doomscrolling. W."],
  },
  hyped: {
    formal: ["{n}-day streak. Consistency is working, {name}.", "Excellent momentum: {n} days in a row."],
    fun: ["{n}-DAY STREAK! You're on fire, {name}!", "{n} days straight. Keep it rolling!"],
    brainrot: ["{n}-day streak?? {name} is NOT the side character.", "{n} days in a row. Aura +{n}000. Absolute sigma behaviour."],
  },
  proud: {
    formal: ["Everything due tonight is done. Well managed.", "All quests cleared. Rest is earned."],
    fun: ["All quests cleared! Victory lap time.", "Board cleared. You actually did it."],
    brainrot: ["Quest board: empty. Teachers: shaking. {name}: unbothered.", "Zero tasks left. That's main-character energy fr."],
  },
  focused: {
    formal: ["Next up: {subject}. A short focused session will help.", "{subject} needs attention this week. Start with 25 minutes."],
    fun: ["{subject} is calling. 25 minutes and you'll feel unstoppable.", "Quick {subject} session? I'll keep the timer."],
    brainrot: ["{subject} is lowkey getting ignored. Lock in for 25.", "Time to lock in on {subject}. No cap, just 25 minutes."],
  },
  worried: {
    formal: ["You have {n} overdue {items}. Let's clear the smallest one first.", "You have {n} overdue {tasks}. One at a time is enough."],
    fun: ["Uh oh, {n} {quests} {are} overdue. Let's rescue the easiest one!", "{n} overdue. Don't panic: smallest first."],
    brainrot: ["{n} overdue {tasks} {are} giving villain arc. Let's fix the plot.", "Bro has {n} overdue {quests}. Small one first, we're not cooked yet."],
  },
  sleepy: {
    formal: ["No study logged today yet. Even 10 minutes counts.", "Quiet day so far. A short session keeps your streak."],
    fun: ["It's been quiet... 10 minutes to keep the streak alive?", "Wake me up with one tiny task?"],
    brainrot: ["Zero minutes today. The streak is on life support.", "Not studying today is crazy work. 10 minutes, then go touch grass."],
  },
};

const BOSS_TAUNTS: Record<Vibe, string[]> = {
  formal: ["{boss} awaits. Every quiz answer and focus minute weakens it.", "{boss} has {n}% health left."],
  fun: ["{boss} is shaking! Only {n}% HP left.", "Hit {boss} with a quiz combo!"],
  brainrot: ["{boss} thought it was HIM. {n}% HP left.", "{boss} is about to get ratio'd by your revision."],
};

function pick<T>(arr: T[], seed: string): T {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

function fill(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

/** Pick the companion's mood + line from the student's situation. Seeded by date so it changes daily, not on every refresh. */
export function companionSay(opts: {
  vibe: Vibe;
  nickname: string;
  date: string;
  streak: number;
  overdue: number;
  openTonight: number;
  minutesToday: number;
  focusSubject?: string | null;
}): { mood: Mood; line: string } {
  const mood: Mood =
    opts.overdue > 0 ? "worried"
    : opts.openTonight === 0 && opts.minutesToday > 0 ? "proud"
    : opts.streak >= 3 ? "hyped"
    : opts.minutesToday === 0 && opts.focusSubject ? "focused"
    : opts.minutesToday === 0 ? "sleepy"
    : "welcome";
  const vars = {
    name: opts.nickname,
    n: mood === "worried" ? opts.overdue : opts.streak,
    subject: opts.focusSubject ?? "your weakest subject",
    items: opts.overdue === 1 ? "item" : "items",
    tasks: opts.overdue === 1 ? "task" : "tasks",
    quests: opts.overdue === 1 ? "quest" : "quests",
    are: opts.overdue === 1 ? "is" : "are",
  };
  return { mood, line: fill(pick(LINES[mood][opts.vibe], opts.date + mood), vars) };
}

const BOSS_TAUNTS_FRESH: Record<Vibe, string[]> = {
  formal: ["{boss} awaits at full strength. Every quiz answer and focus minute weakens it.", "{boss} is untouched. Start a focus session or quiz to deal the first hit."],
  fun: ["{boss} is at full strength! Hit it with a focus session or quiz combo.", "{boss} hasn't taken a scratch yet. Deal the first hit!"],
  brainrot: ["{boss} is sitting at full HP. Time to lock in and deal the first hit.", "{boss} thinks it's safe at 100% HP. Prove it wrong."],
};

export function bossTaunt(vibe: Vibe, boss: string, hpPercent: number, seed: string) {
  const pool = hpPercent >= 95 ? BOSS_TAUNTS_FRESH[vibe] : BOSS_TAUNTS[vibe];
  return fill(pick(pool, seed), { boss, n: hpPercent });
}
