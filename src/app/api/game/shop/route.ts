import { z } from "zod";
import { check, HttpError, parseBody, requireStudent, route } from "@/lib/api";

/** Shop: items, what you own, your coins. Cosmetics + streak freezes only (no pay-to-win). */
export const GET = route(async () => {
  const { db, user } = await requireStudent();
  const [items, inv, coins] = await Promise.all([
    db.from("shop_items").select("key, kind, name, price, min_level").order("price"),
    db.from("inventory").select("item_key, qty").eq("user_id", user.id),
    db.rpc("my_coins"),
  ]);
  const owned = check(inv, "load inventory") ?? [];
  return Response.json({
    coins: Number(coins.data ?? 0),
    items: (check(items, "load shop") ?? []).map((i) => ({ ...i, owned: owned.find((o) => o.item_key === i.key)?.qty ?? 0 })),
  });
});

const Body = z.object({ item: z.string().min(1).max(40) });

const REASONS: [RegExp, string, number][] = [
  [/not enough coins/i, "Not enough coins yet. Clear some quests!", 402],
  [/level too low/i, "Reach a higher level to unlock this.", 403],
  [/already owned/i, "You already own this.", 409],
  [/no such item/i, "Item not found.", 404],
];

/** Buy an item. Price, level gate and balance are all checked in the database. */
export const POST = route(async (request: Request) => {
  const { db } = await requireStudent();
  const { item } = await parseBody(request, Body);
  const { data, error } = await db.rpc("buy_item", { p_item: item });
  if (error) {
    const hit = REASONS.find(([re]) => re.test(error.message));
    throw new HttpError(hit?.[2] ?? 400, hit?.[1] ?? "Could not buy that.");
  }
  return Response.json({ coins: data });
});
