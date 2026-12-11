"use client";
import { useEffect, useId, useRef, useState } from "react";
import { usePresence } from "./presence";

type Option<T extends string> = { value: T; label: string };

/**
 * Our dropdown: a popover under the field on desktop, an iPhone-style bottom sheet on phones.
 * Long lists get a search box at the top. Keyboard: ↑ ↓ Enter Esc, type to search.
 */
export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  placeholder = "Choose…",
  disabled,
  style,
}: {
  value: T;
  options: readonly Option<T>[];
  onChange: (v: T) => void;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const pres = usePresence(open, 220);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const id = useId();
  const searchable = options.length > 7;
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options;
  const current = options.find((o) => o.value === value);

  const show = () => {
    setQ("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (o: Option<T>) => {
    onChange(o.value);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    if (searchable && window.matchMedia("(min-width: 721px)").matches) search.current?.focus(); // no keyboard pop-up on phones
    return () => document.removeEventListener("pointerdown", away);
  }, [open, searchable]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === "Escape") return (e.preventDefault(), setOpen(false));
    if (e.key === "ArrowDown") return (e.preventDefault(), setActive((a) => Math.min(shown.length - 1, a + 1)));
    if (e.key === "ArrowUp") return (e.preventDefault(), setActive((a) => Math.max(0, a - 1)));
    if (e.key === "Enter" && shown[active]) return (e.preventDefault(), pick(shown[active]));
  };

  return (
    <div ref={root} className="gp-select" onKeyDown={onKey} style={style}>
      <button
        type="button"
        className="gp-input gp-select-btn"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span className={current ? undefined : "gp-dim"}>{current?.label ?? placeholder}</span>
        <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 10l5 5 5-5" />
        </svg>
      </button>
      {pres.mounted && (
        <>
          <div className="gp-select-scrim" data-leaving={pres.leaving || undefined} aria-hidden onClick={() => setOpen(false)} />
          <div className="gp-select-pop" data-leaving={pres.leaving || undefined}>
            <div className="gp-select-grab" aria-hidden />
            <p className="gp-select-title">{label}</p>
            {searchable && (
              <input
                ref={search}
                className="gp-input gp-select-search"
                type="search"
                placeholder="Search…"
                aria-label={`Search ${label}`}
                value={q}
                onChange={(e) => (setQ(e.target.value), setActive(0))}
              />
            )}
            <ul id={`${id}-list`} role="listbox" aria-label={label}>
              {shown.map((o, i) => (
                <li
                  key={o.value}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={o.value === value}
                  data-active={i === active || undefined}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => pick(o)}
                >
                  {o.label}
                  {o.value === value && (
                    <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12l5 5 9-10" />
                    </svg>
                  )}
                </li>
              ))}
              {!shown.length && <li className="gp-dim" role="presentation" aria-live="polite">No match for “{q}”</li>}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
