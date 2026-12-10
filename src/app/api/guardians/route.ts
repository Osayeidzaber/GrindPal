import { check, requireStudent, route } from "@/lib/api";

/** Student: the parents and teachers linked to me. */
export const GET = route(async () => {
  const { db } = await requireStudent();
  const links = check(await db.rpc("my_guardians"), "load linked adults") ?? [];
  return Response.json({ links });
});
