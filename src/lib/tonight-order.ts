"use client";
import { useCallback, useSyncExternalStore } from "react";

/**
 * Your own order for tonight's tasks (drag to reorder on Tonight and Today).
 * Kept per evening in this browser: it's a preference about tonight, not data the server needs.
 */
type Keyed = { taskId?: string; examId?: string; title: string };
export const itemKey = (x: Keyed) => `${x.taskId ?? x.examId ?? ""}:${x.title}`;

const storeKey = (date: string) => `gp-tonight-order:${date}`;
const listeners = new Set<() => void>();
const read = (date: string) => {
  try {
    return localStorage.getItem(storeKey(date)) ?? "";
  } catch {
    return "";
  }
};

export function useTonightOrder(date: string | undefined) {
  const raw = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => (date ? read(date) : ""),
    () => "",
  );
  const order: string[] = raw ? (JSON.parse(raw) as string[]) : [];

  /** Items in your saved order; anything new goes at the end, in the server's order. */
  const apply = <T extends Keyed>(items: T[]): T[] => {
    if (!order.length) return items;
    const pos = new Map(order.map((k, i) => [k, i]));
    return [...items].sort((a, b) => (pos.get(itemKey(a)) ?? 999) - (pos.get(itemKey(b)) ?? 999));
  };

  const save = useCallback(
    (items: Keyed[]) => {
      if (!date) return;
      try {
        localStorage.setItem(storeKey(date), JSON.stringify(items.map(itemKey)));
      } catch {}
      listeners.forEach((l) => l());
    },
    [date],
  );
  return { apply, save };
}
