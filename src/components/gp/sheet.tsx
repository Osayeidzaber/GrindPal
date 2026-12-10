"use client";
import Link from "next/link";
import { Drawer } from "vaul";

/** Phone "More" menu as a real iOS-style bottom sheet: drag down to dismiss, background scales back. */
export function MoreSheet({ open, onOpenChange, items, path }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  items: { href: string; label: string }[];
  path: string;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="gp-sheet-scrim" />
        <Drawer.Content className="gp gp-sheet" aria-describedby={undefined}>
          <span className="gp-sheet-grab" aria-hidden />
          <Drawer.Title className="gp-sheet-title">More</Drawer.Title>
          <nav className="gp-sheet-list" aria-label="More">
            {items.map((n) => (
              <Link key={n.href} href={n.href} className="gp-sheet-item" aria-current={path.startsWith(n.href) ? "page" : undefined} onClick={() => onOpenChange(false)}>
                {n.label}
                <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
              </Link>
            ))}
          </nav>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
