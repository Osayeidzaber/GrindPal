"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, ViewTransition, type ReactNode } from "react";
import { useApi } from "@/lib/client";
import { applyPrefs } from "./prefs";
import { Buddy } from "./buddy";
import { useSlidingPill } from "./ui";

const NAV = [
  { href: "/dashboard", label: "Today" },
  { href: "/diary", label: "Diary" },
  { href: "/schedule", label: "Planner" },
  { href: "/subjects", label: "Subjects" },
  { href: "/learn", label: "Study" },
  { href: "/focus", label: "Focus" },
  { href: "/goals", label: "Goals" },
  { href: "/progress", label: "Progress" },
  { href: "/friends", label: "Friends" },
];

// Phone tab bar: the 4 most-used places, the rest under "More".
const ICON: Record<string, string> = {
  "/dashboard": "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  "/diary": "M6 3h11a2 2 0 0 1 2 2v16l-4-2-4 2-4-2-3 2V5a2 2 0 0 1 2-2zM9 8h6M9 12h6",
  "/learn": "M2 8l10-5 10 5-10 5zM6 10v5c0 2 3 4 6 4s6-2 6-4v-5",
  "/focus": "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M9 2h6",
  more: "M3 6h18M3 12h18M3 18h18",
};
const TABS = ["/dashboard", "/diary", "/learn", "/focus"];
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

function TabBar({ path, current }: { path: string; current: number }) {
  const [open, setOpen] = useState(false);
  const rest = NAV.filter((n) => !TABS.includes(n.href));
  const inMore = rest.some((n) => path.startsWith(n.href)) || path.startsWith("/settings");
  // A pill slides behind the active tab, like iOS.
  const { ref: barRef, pill: barPill } = useSlidingPill('[aria-current="page"]', [path]);
  return (
    <>
      {open && <div className="gp-more-scrim" onClick={() => setOpen(false)} aria-hidden />}
      {open && (
        <div className="gp-more" role="menu">
          {[...rest, { href: "/settings", label: "Settings" }].map((n) => (
            <Link key={n.href} href={n.href} role="menuitem" className="gp-btn" aria-current={path.startsWith(n.href) ? "page" : undefined} onClick={() => setOpen(false)}>
              {n.label}
            </Link>
          ))}
        </div>
      )}
      <nav ref={barRef} className="gp-tabbar" aria-label="Main">
        {barPill}
        {TABS.map((href) => {
          const i = NAV.findIndex((n) => n.href === href);
          return (
            <Link key={href} href={href} transitionTypes={[i > current ? "gp-fwd" : "gp-back"]} aria-current={path.startsWith(href) ? "page" : undefined} onClick={() => setOpen(false)}>
              <Icon d={ICON[href]} />
              <span className="gp-tl">{NAV[i].label}</span>
            </Link>
          );
        })}
        <button type="button" aria-expanded={open} aria-current={inMore ? "page" : undefined} onClick={() => setOpen(!open)}>
          <Icon d={ICON.more} />
          <span className="gp-tl">More</span>
        </button>
      </nav>
    </>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  // Display preferences from the profile (large text, contrast, motion).
  const me = useApi<{ profile: { large_text: boolean; high_contrast: boolean; reduce_motion: boolean } }>("/api/me");
  useEffect(() => {
    if (me.data) applyPrefs(me.data.profile);
  }, [me.data]);
  const current = NAV.findIndex((n) => path.startsWith(n.href));
  const title = path.startsWith("/settings") ? "Settings" : path.startsWith("/tonight") ? "Tonight" : NAV[current]?.label ?? "";
  // Phone: title collapses into the top bar once scrolled; tab bar shrinks while scrolling down.
  useEffect(() => {
    let last = window.scrollY;
    const html = document.documentElement;
    const onScroll = () => {
      const y = window.scrollY;
      html.toggleAttribute("data-scrolled", y > 56);
      if (Math.abs(y - last) > 6) html.toggleAttribute("data-down", y > last && y > 120);
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [path]);
  const { ref, pill } = useSlidingPill('[aria-current="page"]', [path]);
  return (
    <div className="gp">
      <div className="gp-top" style={{ viewTransitionName: "gp-header" }}>
        <Link href="/dashboard" className="gp-logo" transitionTypes={["gp-back"]}>
          <Image src="/pal/png/icon-256.png" alt="" width={36} height={36} style={{ borderRadius: 11 }} />
          <span>grindpal</span>
        </Link>
        <span className="gp-top-title" aria-hidden>{title}</span>
        <nav ref={ref} aria-label="Main" className="gp-nav">
          {pill}
          {NAV.map((n, i) => (
            <Link key={n.href} href={n.href} transitionTypes={[i > current ? "gp-fwd" : "gp-back"]} aria-current={i === current ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div style={{ display: "flex", gap: 8 }}>
          <Buddy />
          <Link href="/settings" className="gp-btn" aria-current={path.startsWith("/settings") ? "page" : undefined}>Settings</Link>
        </div>
      </div>
      <ViewTransition key={path} enter={{ "gp-fwd": "gp-fwd", "gp-back": "gp-back", default: "none" }} exit={{ "gp-fwd": "gp-fwd", "gp-back": "gp-back", default: "none" }} default="none">
        <main className="gp-main">{children}</main>
      </ViewTransition>
      <TabBar path={path} current={current} />
    </div>
  );
}
