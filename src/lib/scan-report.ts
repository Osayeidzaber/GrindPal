import type { SyllabusScan, TimetableScan } from "@/lib/ai/schemas";
import { dayIndex } from "@/lib/schedule";

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pl = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

export type ScanReport = {
  /** complete = looks fully read · check = read, but some parts need a look · retake = take the photo again */
  status: "complete" | "check" | "retake";
  summary: string;
  read: string[];
  notRead: { what: string; why: string }[];
  needsCheck: string[];
};

/** Turn the AI's scan into a plain report: what was read, what wasn't, what to double-check. */
export function timetableReport(scan: TimetableScan): ScanReport {
  const classes = scan.classes;
  const days = [...new Set(classes.map((c) => dayIndex(c.day)).filter((d): d is number => d !== null))].sort();
  const subjects = [...new Set(classes.map((c) => c.subject.trim().toLowerCase()))];
  const unclear = classes.filter((c) => c.unclear);
  const badDays = classes.filter((c) => dayIndex(c.day) === null);
  const noEnd = classes.filter((c) => !c.end).length;

  const read: string[] = [];
  if (classes.length) {
    read.push(`${classes.length} classes across ${days.length} ${(days.length) === 1 ? "day" : "days"}: ${days.map((d) => DAY[d]).join(", ") || "none"}`);
    read.push(`${subjects.length} subjects`);
  }
  const needsCheck = [
    ...unclear.map((c) => `${typeof c.day === "number" ? DAY[c.day] : c.day} ${c.start}: "${c.subject}" was hard to read`),
    ...badDays.map((c) => `"${c.subject}" at ${c.start}: day "${c.day}" not recognised`),
  ];
  // Gaps inside the school week (e.g. Mon, Tue, Thu found → Wed missing)
  if (days.length >= 2) {
    for (let d = days[0]; d <= days[days.length - 1]; d++) {
      if (!days.includes(d)) needsCheck.push(`No classes found for ${DAY[d]}: was that column cut off or blurry?`);
    }
  }
  if (noEnd) needsCheck.push(`${noEnd} ${pl(noEnd, "class", "classes")} ${noEnd === 1 ? "has" : "have"} no end time.`);

  const notRead = scan.not_read;
  const status =
    scan.image_quality === "not_a_match" || classes.length === 0 || scan.image_quality === "hard_to_read" ? "retake"
    : needsCheck.length || notRead.length || scan.image_quality === "partly_clear" ? "check"
    : "complete";

  const checks = needsCheck.length + notRead.length;
  const summary =
    status === "retake"
      ? scan.image_quality === "not_a_match"
        ? "This doesn't look like a class timetable. Please take a photo of your timetable."
        : "Couldn't read enough of this photo. Try again in good light, flat, with the whole timetable in view."
      : status === "check"
        ? `Read ${classes.length} classes. ${checks} ${pl(checks, "thing")} ${checks === 1 ? "needs" : "need"} a quick check before saving.`
        : `Read all ${classes.length} classes. Have a quick look, then save.`;

  return { status, summary, read, notRead, needsCheck };
}

export function syllabusReport(scan: SyllabusScan): ScanReport {
  const topicCount = scan.subjects.reduce((n, s) => n + s.topics.length, 0);
  const read = scan.subjects.map((s) => `${s.name}: ${s.topics.length} ${pl(s.topics.length, "topic")}`);
  const needsCheck = scan.subjects.flatMap((s) => (s.unclear_topics ?? []).map((t) => `${s.name}: "${t}" was hard to read`));
  const empty = scan.subjects.filter((s) => s.topics.length === 0).map((s) => `${s.name}: no topics found`);
  needsCheck.push(...empty);

  const notRead = scan.not_read;
  const status =
    scan.image_quality === "not_a_match" || topicCount === 0 || scan.image_quality === "hard_to_read" ? "retake"
    : needsCheck.length || notRead.length || scan.image_quality === "partly_clear" ? "check"
    : "complete";

  const subs = scan.subjects.length;
  const checks = needsCheck.length + notRead.length;
  const summary =
    status === "retake"
      ? scan.image_quality === "not_a_match"
        ? "This doesn't look like a syllabus page. Please take a photo of your syllabus."
        : "Couldn't read enough of this page. Try again in good light with the page flat."
      : status === "check"
        ? `Read ${topicCount} topics in ${subs} ${pl(subs, "subject")}. ${checks} ${pl(checks, "thing")} ${checks === 1 ? "needs" : "need"} a check.`
        : `Read ${topicCount} topics in ${subs} ${pl(subs, "subject")}.`;

  return { status, summary, read, notRead, needsCheck };
}
