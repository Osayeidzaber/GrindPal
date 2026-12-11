import { requireStudent, route } from "@/lib/api";
import { loadPersona } from "@/lib/persona";

/** Which personal rules are on for this student, and why. The site reads this to shape itself. */
export const GET = route(async () => {
  const { db, profile } = await requireStudent();
  const p = await loadPersona(db, profile);
  return Response.json({ rules: p.rules, on: p.on, facts: p.facts });
});
