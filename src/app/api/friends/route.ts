import { z } from "zod";
import { check, HttpError, parseBody, rateLimit, requireStudent, route } from "@/lib/api";

/** My friend code, friends and pending requests. */
export const GET = route(async () => {
  const { db, profile } = await requireStudent();
  const friends = check(await db.rpc("my_friends"), "load friends") ?? [];
  return Response.json({ myCode: profile.friend_code, friends });
});

const Body = z.object({ code: z.string().trim().min(6).max(12).regex(/^[A-Za-z0-9]+$/, "Codes are letters and numbers") });

/** Add a friend by their code. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  await rateLimit(db, `friend:${user.id}`, 20, 3600); // stops code guessing
  const { code } = await parseBody(request, Body);
  const { data, error } = await db.rpc("send_friend_request", { p_code: code });
  if (error) {
    if (/own code/i.test(error.message)) throw new HttpError(400, "That's your own code!");
    if (/limit/i.test(error.message)) throw new HttpError(400, "Friend limit reached.");
    if (/no one/i.test(error.message)) throw new HttpError(400, "No one has that code.");
    console.error("[friends] request", error);
    throw new HttpError(500, "Couldn't send the request. Try again.");
  }
  return Response.json({ status: data }, { status: 201 });
});
