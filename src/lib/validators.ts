import { z } from "zod";

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date as YYYY-MM-DD");
export const hhmm = z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/, "time as HH:MM");
export const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "colour as #RRGGBB");

export const TaskInput = z.object({
  title: z.string().trim().min(1).max(200),
  subject_id: z.uuid().nullable().optional(),
  parent_task_id: z.uuid().nullable().optional(),
  type: z.enum(["homework", "test", "project", "revision", "other"]).default("homework"),
  status: z.enum(["todo", "in_progress", "done"]).default("todo"),
  due_date: isoDate.refine((d) => d >= "2024-01-01" && d <= "2035-12-31", "Pick a date between 2024 and 2035.").nullable().optional(),
  planned_for: isoDate.nullable().optional(),
  est_minutes: z.number().int().min(1).max(600).nullable().optional(),
  priority: z.number().int().min(1).max(3).optional(),
  notes: z.string().max(2000).nullable().optional(),
  source: z.enum(["manual", "ai"]).default("manual"),
});

export const TaskPatch = TaskInput.omit({ source: true, type: true, status: true })
  .extend({
    type: z.enum(["homework", "test", "project", "revision", "other"]),
    status: z.enum(["todo", "in_progress", "done"]),
    position: z.number().int().min(0).max(100_000),
  })
  .partial()
  .strict();

/** True for a time zone the runtime knows (e.g. "Asia/Dhaka"); a bad one would break every date calculation. */
export function validTz(tz: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
