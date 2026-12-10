import { z } from "zod";
import { check, HttpError, parseBody, requireStudent, route } from "@/lib/api";

const Body = z.object({
  slot: z.enum(["skin", "theme", "title"]),
  item: z.string().min(1).max(40).nullable(), // null = unequip
});

/** Equip an owned skin / theme / title. */
export const POST = route(async (request: Request) => {
  const { db, user } = await requireStudent();
  const { slot, item } = await parseBody(request, Body);
  if (item) {
    const owned = check(
      await db.from("inventory").select("qty, shop_items(kind)").eq("user_id", user.id).eq("item_key", item).maybeSingle(),
      "check the item",
    ) as { qty: number; shop_items: { kind: string } | null } | null;
    if (!owned || owned.qty < 1) throw new HttpError(403, "You don't own that yet.");
    if (owned.shop_items?.kind !== slot) throw new HttpError(400, `That isn't a ${slot}.`);
  }
  check(await db.from("profiles").update({ [`equipped_${slot}`]: item }).eq("id", user.id), "equip the item");
  return Response.json({ ok: true, slot, item });
});
