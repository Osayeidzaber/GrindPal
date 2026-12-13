"use client";
import { useEffect, useState } from "react";
import BellToggle from "@/components/rb/BellToggle";

const KEY = "gp-remind";
const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

/** Settings: "Remind me at homework time" (this device only; uses browser notifications). */
export function ReminderToggle() {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setOn(read() && typeof Notification !== "undefined" && Notification.permission === "granted"), 0);
    return () => clearTimeout(t);
  }, []);
  const change = async (next: boolean) => {
    setNote(null);
    if (next) {
      if (typeof Notification === "undefined") return setNote("This browser can't show reminders.");
      const perm = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      if (perm !== "granted") return setNote("Allow notifications for GrindPal in your browser to get reminders.");
    }
    try {
      localStorage.setItem(KEY, next ? "1" : "0");
    } catch {}
    setOn(next);
  };
  return (
    <div className="gp-stack" style={{ gap: 8 }}>
      <BellToggle pressed={on} onChange={change} offLabel="Remind me" onLabel="Reminder on" color="#d8d6e0" background="#2a2930" onColor="#15101b" onBackground="#a6e3d3" size="md" badge={false} />
      {note && <span className="gp-note">{note}</span>}
    </div>
  );
}

/** While the app is open, ping once at homework time (if the reminder is on). */
export function useHomeworkReminder(studyStart: string | undefined) {
  useEffect(() => {
    if (!studyStart || !read() || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const [h, m] = studyStart.split(":").map(Number);
    const at = new Date();
    at.setHours(h, m, 0, 0);
    const wait = at.getTime() - Date.now();
    if (wait <= 0) return;
    const t = setTimeout(() => new Notification("GrindPal", { body: "Homework time. Start with just 10 minutes.", icon: "/pal/png/grind-256.png" }), wait);
    return () => clearTimeout(t);
  }, [studyStart]);
}
