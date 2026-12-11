"use client";
import { Reorder, useDragControls } from "motion/react";
import { useState, type ReactNode } from "react";

/**
 * Drag-to-reorder list. Rows move out of the way while you drag (motion's Reorder).
 * Drag starts from the grip only, so the page still scrolls and swipes normally on phones.
 * `locked` rows (already done or in progress) stay where they are.
 */
export function ReorderList<T>({ items, keyOf, locked, onReorder, render, className }: {
  items: T[];
  keyOf: (x: T) => string;
  locked?: (x: T, index: number) => boolean;
  onReorder: (items: T[]) => void;
  render: (x: T, grip: ReactNode | null, index: number) => ReactNode;
  className?: string;
}) {
  const [said, setSaid] = useState("");
  const fixed = items.filter((x, i) => locked?.(x, i));
  const movable = items.filter((x, i) => !locked?.(x, i));
  return (
    <div className={className}>
      {fixed.map((x, i) => <div key={keyOf(x)}>{render(x, null, i)}</div>)}
      <Reorder.Group as="div" axis="y" values={movable} onReorder={(next) => onReorder([...fixed, ...next])} className="gp-reorder" data-noswipe>
        {movable.map((x, i) => (
          <Row
            key={keyOf(x)}
            value={x}
            // Keyboard: focus the handle, then arrow up/down moves the row one place.
            onMove={(dir) => {
              const j = i + dir;
              if (j < 0 || j >= movable.length) return;
              const next = [...movable];
              [next[i], next[j]] = [next[j], next[i]];
              onReorder([...fixed, ...next]);
              setSaid(`Moved to position ${fixed.length + j + 1} of ${items.length}`);
            }}
            render={(grip) => render(x, movable.length > 1 ? grip : null, fixed.length + i)}
          />
        ))}
      </Reorder.Group>
      <span className="sr-only" aria-live="polite">{said}</span>
    </div>
  );
}

function Row<T>({ value, render, onMove }: { value: T; render: (grip: ReactNode) => ReactNode; onMove: (dir: -1 | 1) => void }) {
  const controls = useDragControls();
  const grip = (
    <span
      className="gp-grip"
      role="button"
      tabIndex={0}
      aria-label="Reorder: drag, or press the up and down arrow keys"
      title="Drag to reorder"
      onPointerDown={(e) => (e.preventDefault(), controls.start(e))}
      onClick={(e) => (e.preventDefault(), e.stopPropagation())}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          onMove(e.key === "ArrowUp" ? -1 : 1);
          const el = e.currentTarget;
          requestAnimationFrame(() => el.focus());
        }
      }}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
    </span>
  );
  return (
    <Reorder.Item as="div" value={value} dragListener={false} dragControls={controls} className="gp-reorder-item" whileDrag={{ scale: 1.02, boxShadow: "var(--shadow)", zIndex: 5 }} transition={{ type: "spring", stiffness: 500, damping: 38 }}>
      {render(grip)}
    </Reorder.Item>
  );
}
