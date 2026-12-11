"use client";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Drawer } from "vaul";
import { haptic } from "./haptic";

const PHONE = "(max-width: 720px)";
const sub = (cb: () => void) => {
  const mq = matchMedia(PHONE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
/** True on phones (≤720px). Server and hydration render say false, so markup never mismatches. */
export const usePhone = () => useSyncExternalStore(sub, () => matchMedia(PHONE).matches, () => false);

/** iOS-style bottom sheet (vaul): drag down to dismiss, light haptic when it snaps open or closed. */
export function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode }) {
  const was = useRef(open);
  useEffect(() => {
    if (was.current !== open) haptic("snap");
    was.current = open;
  }, [open]);
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="gp-sheet-scrim" />
        <Drawer.Content
          className="gp gp-sheet"
          aria-describedby={undefined}
          tabIndex={-1}
          // Move focus into the sheet (the panel itself, not a field, so the phone keyboard stays down); Radix keeps it trapped there.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
          }}
        >
          <span className="gp-sheet-grab" aria-hidden />
          <Drawer.Title className="gp-sheet-head">{title}</Drawer.Title>
          <div className="gp-sheet-body">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
