"use client";
import { usePresence } from "./presence";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, ViewTransition, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { api, preload, refreshAll, useApi } from "@/lib/client";
import { BrandLogo } from "./brand";
import { Pal } from "./pal";
import { applyPrefs } from "./prefs";
import { Buddy } from "./buddy";
import { Tour } from "./tour";
import { PalWalker } from "./pal-walker";
import { Avatar } from "./avatar";
import { WipeReveal } from "./wipe";
import { MotionKit } from "./motion-kit";
import { useSlidingPill } from "./ui";
import { useHomeworkReminder } from "./reminder";
import { useReducedMotion } from "./reduce-motion";
import { CommandButton, CommandPalette } from "./command";

// Nav v2 (user decision 11 Dec 2026): a short pill (4 places + Menu), centred in the top bar on desktop,
// floating at the bottom on phones; everything else lives in a push-over drawer.
const P: Record<string, string> = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  moon: "M20 15A8 8 0 1 1 9 4a6 6 0 0 0 11 11z",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5",
  timer: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M9 2h6",
  menu: "M4 7h16M4 12h10M4 17h16",
  cam: "M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  cal: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4",
  flag: "M5 21V4h11l-2 4 2 4H5",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  note: "M6 3h9l4 4v14H6zM9 12h7M9 16h5",
  grid: "M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  gift: "M3 8h18v13H3zM12 8v13M3 12h18M12 8S10 3 7.5 4.5 9 8 12 8s4.5-2 4.5-3.5S12 8 12 8",
  users: "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6",
  cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  close: "M6 6l12 12M18 6L6 18",
  chat: "M4 5h16v11H9l-5 4z",
};
const Icon = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
/** Navigation follows the hackathon's five parts: Today, then My Subjects, My Work, My Learning, My Progress. Ask Pal (AI) is on every page. */
const DOCK = [
  { href: "/dashboard", label: "Today", icon: "home" },
  { href: "/work", label: "Work", icon: "note" },
  { href: "/learn", label: "Learning", icon: "book" },
  { href: "/progress", label: "Progress", icon: "chart" },
];
const GROUPS: { name: string; items: { href: string; label: string; icon: string }[] }[] = [
  { name: "Today", items: [DOCK[0], { href: "/tonight", label: "Tonight's plan", icon: "moon" }, { href: "/diary", label: "Snap diary", icon: "cam" }, { href: "/focus", label: "Focus timer", icon: "timer" }] },
  { name: "My Subjects", items: [{ href: "/subjects", label: "Subjects", icon: "grid" }, { href: "/study", label: "Study space", icon: "book" }, { href: "/papers", label: "Past papers", icon: "note" }] },
  { name: "My Work", items: [{ href: "/work", label: "Homework & tests", icon: "note" }, { href: "/schedule", label: "Planner & calendar", icon: "cal" }, { href: "/exams", label: "Exams", icon: "flag" }, { href: "/goals", label: "Goals", icon: "target" }] },
  { name: "My Learning", items: [{ href: "/learn", label: "Flashcards & tests", icon: "book" }, { href: "/learn#notes", label: "Notes", icon: "note" }, { href: "/learn#technique", label: "Exam technique", icon: "target" }] },
  { name: "My Progress", items: [{ href: "/progress", label: "Progress & grades", icon: "chart" }, { href: "/play", label: "Pal & rewards", icon: "gift" }, { href: "/friends", label: "Friends", icon: "users" }] },
  { name: "You", items: [{ href: "/settings", label: "Settings", icon: "cog" }, { href: "/about", label: "How it works & AI", icon: "chat" }] },
];
const ORDER = ["/dashboard", "/tonight", "/diary", "/focus", "/subjects", "/study", "/papers", "/work", "/schedule", "/exams", "/goals", "/learn", "/progress", "/play", "/friends", "/settings"];
const TITLES: Record<string, string> = { "/dashboard": "Today", "/exams": "Exams", "/tonight": "Tonight", "/work": "My work", "/papers": "Past papers", "/diary": "Diary", "/schedule": "Planner", "/goals": "Goals", "/learn": "Learning", "/study": "Study space", "/subjects": "Subjects", "/focus": "Focus", "/progress": "Progress", "/play": "Rewards", "/friends": "Friends", "/settings": "Settings", "/exam": "Exam" };

function Drawer({ open, path, onClose, name, avatar }: { open: boolean; path: string; onClose: () => void; name?: string; avatar?: string | null }) {
  const [q, setQ] = useState("");
  const match = (label: string) => !q.trim() || label.toLowerCase().includes(q.trim().toLowerCase());
  return (
    <aside className="gp-drawer" aria-label="All pages" aria-hidden={!open} inert={!open}>
      <button type="button" className="gp-drawer-x" aria-label="Close menu" onClick={onClose}>
        <Icon d={P.close} />
      </button>
      <Link href="/settings" className="gp-drawer-me">
        <Avatar value={avatar} name={name} size={44} />
        <span><b>{name ?? "You"}</b><small>Profile and settings</small></span>
      </Link>
      {GROUPS.filter((g) => g.items.some((n) => match(n.label))).map((g) => (
        <div key={g.name} className="gp-drawer-grp">
          <span>{g.name}</span>
          {g.items.filter((n) => match(n.label)).map((n) => {
            const on = !n.href.includes("#") && path.startsWith(n.href);
            return (
              <Link key={n.href + n.label} href={n.href} aria-current={on ? "page" : undefined}>
                <Icon d={P[n.icon]} />
                {n.label}
              </Link>
            );
          })}
        </div>
      ))}
      <input className="gp-drawer-search" type="search" placeholder="Search pages…" aria-label="Search pages" value={q} onChange={(e) => setQ(e.target.value)} />
      <button type="button" className="gp-drawer-close" onClick={onClose}>
        <Icon d={P.close} />
        Close menu
      </button>
    </aside>
  );
}

// Press and hold a tab for shortcuts.
const SHORTCUTS: Record<string, { href: string; label: string }[]> = {
  "/dashboard": [{ href: "/tonight", label: "Start tonight" }, { href: "/work#add", label: "Add homework" }, { href: "/diary", label: "Snap today's diary" }],
  "/tonight": [{ href: "/tonight", label: "Start tonight" }, { href: "/work#add", label: "Add homework" }, { href: "/exams", label: "Next exam" }],
  "/learn": [{ href: "/learn#test", label: "Start a quiz" }, { href: "/learn#cards", label: "Flashcards" }, { href: "/learn#notes", label: "Notes" }],
  "/focus": [{ href: "/subjects", label: "Log time without the timer" }, { href: "/goals", label: "Goals" }, { href: "/progress", label: "My study time" }],
};

function Dock({ path, current, open, onMenu }: { path: string; current: number; open: boolean; onMenu: () => void }) {
  const { ref, pill } = useSlidingPill('[aria-current="page"]', [path]);
  const [held, setHeld] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  if (held && held !== last) setLast(held);
  const menuShown = usePresence(!!held, 220);
  const shortcutsFor = held ?? (menuShown.mounted ? last : null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fired = useRef(false);
  // Small bounce on the tapped icon (Web Animations, so it replays on every tap; skipped with reduced motion).
  const reduce = useReducedMotion();
  const bounce = (el: HTMLElement) =>
    !reduce && el.querySelector("svg")?.animate([{ transform: "none" }, { transform: "scale(.92)" }, { transform: "translateY(-2px) scale(1.05)" }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(.16,1,.3,1)" });
  useEffect(() => {
    if (!held) return;
    const close = (e: PointerEvent) => !(e.target as HTMLElement).closest(".gp-shortcuts") && setHeld(null);
    const t = setTimeout(() => window.addEventListener("pointerdown", close), 0);
    return () => (clearTimeout(t), window.removeEventListener("pointerdown", close));
  }, [held]);
  return (
    <nav ref={ref} className="gp-dock" aria-label="Main">
      {pill}
      {DOCK.map((n) => {
        const i = ORDER.indexOf(n.href);
        return (
          <span key={n.href} className="gp-dock-item">
            <Link
              href={n.href}
              transitionTypes={[i > current ? "gp-fwd" : "gp-back"]}
              aria-current={path.startsWith(n.href) ? "page" : undefined}
              aria-haspopup="menu"
              onPointerDown={() => {
                fired.current = false;
                timer.current = setTimeout(() => ((fired.current = true), setHeld(n.href)), 450);
              }}
              onPointerUp={() => clearTimeout(timer.current)}
              onPointerLeave={() => clearTimeout(timer.current)}
              onContextMenu={(e) => e.preventDefault()}
              onClick={(e) => {
                // A long-press opened the shortcuts: swallow only the click that ends that press.
                if (fired.current) return void ((fired.current = false), e.preventDefault());
                bounce(e.currentTarget);
              }}
            >
              <Icon d={P[n.icon]} />
              <span className="gp-tl">{n.label}</span>
            </Link>
            {shortcutsFor === n.href && (
              <span className="gp-shortcuts" data-leaving={menuShown.leaving || undefined} role="menu" aria-label={`${n.label} shortcuts`}>
                {SHORTCUTS[n.href].map((x) => (
                  <Link key={x.label} href={x.href} role="menuitem" onClick={() => setHeld(null)}>{x.label}</Link>
                ))}
              </span>
            )}
          </span>
        );
      })}
      <span className="gp-dock-sep" aria-hidden />
      <button type="button" aria-expanded={open} aria-label={open ? "Close menu" : "Menu, all pages"} onClick={(e) => (bounce(e.currentTarget), onMenu())}>
        <span className="gp-morph" key={open ? "x" : "m"}><Icon d={open ? P.close : P.menu} /></span>
        <span className="gp-tl">{open ? "Close" : "Menu"}</span>
      </button>
    </nav>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  // Phone: pages outside the 4 main tabs get a Back button (history if we came from inside the app, else Today).
  const router = useRouter();
  const isTab = DOCK.some((t) => path.startsWith(t.href));
  const visits = useRef(0); // pages opened inside the app this session
  useEffect(() => {
    visits.current += 1;
  }, [path]);
  const goBack = useCallback(() => {
    if (visits.current > 1) router.back();
    else router.push("/dashboard");
  }, [router]);
  // Display preferences from the profile (large text, contrast, motion).
  const me = useApi<{ profile: { large_text: boolean; high_contrast: boolean; reduce_motion: boolean; study_start?: string; nickname?: string; avatar?: string | null; timezone?: string } }>("/api/me");
  // One clock everywhere: the server works out "today" in the account's time zone, pages use the device's clock.
  // If they differ (signed up elsewhere, travelling, the demo), set the account to this device's zone and reload.
  const savedTz = me.data?.profile.timezone;
  useEffect(() => {
    if (!savedTz) return;
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (here && here !== savedTz) void api("/api/me", { method: "PATCH", body: { timezone: here } }).then(refreshAll, () => {});
  }, [savedTz]);
  useHomeworkReminder(me.data?.profile.study_start);
  useEffect(() => {
    if (me.data) applyPrefs(me.data.profile);
  }, [me.data]);
  // Once signed in, quietly load what the main pages need so moving around costs no waiting (and no repeat calls).
  const signedIn = !!me.data;
  useEffect(() => {
    if (signedIn) preload(["/api/subjects", "/api/tasks?status=open", "/api/tasks", "/api/exams", "/api/tonight", "/api/setup/progress"]);
  }, [signedIn]);
  const current = ORDER.findIndex((h) => path.startsWith(h));
  const title = Object.entries(TITLES).find(([h]) => path.startsWith(h))?.[1] ?? "";
  const [menu, setMenuState] = useState(false);
  // The page card keeps your scroll position: read it at the moment the menu opens.
  const scrollAt = useRef(0);
  const setMenu = useCallback((open: boolean) => {
    if (open && !document.documentElement.hasAttribute("data-menu")) scrollAt.current = window.scrollY;
    setMenuState(open);
  }, []);
  // Push-over drawer: the page you're on becomes a card that slides right, kept at your scroll position.
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el || !menu) return;
    if (!window.matchMedia("(max-width: 720px)").matches) return;
    const y = scrollAt.current;
    document.documentElement.setAttribute("data-menu", "");
    const f = requestAnimationFrame(() => (el.scrollTop = y)); // the stage is now a fixed card: scroll it to where you were
    return () => {
      cancelAnimationFrame(f);
      const at = el.scrollTop; // where the card was when you closed it (top of a new page, if you navigated)
      document.documentElement.removeAttribute("data-menu");
      window.scrollTo(0, at);
    };
  }, [menu]);
  // Phones:
  //  - on Today/Tonight/Study/Focus: swipe right from the left edge opens the drawer, a sideways swipe anywhere
  //    moves to the next or previous tab;
  //  - on pages with a Back button: swiping right from the left edge (or a quick swipe anywhere) goes back;
  //  - swipe left closes the drawer.
  useEffect(() => {
    let x0 = -1, y0 = 0, edge = false, t0 = 0;
    const blocked = (el: EventTarget | null) =>
      !!(el as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable], .gp-seg, .gp-dock, [data-noswipe], .gp-tour2, .lp-stage");
    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      x0 = blocked(e.target) && !menu ? -1 : t.clientX;
      y0 = t.clientY;
      edge = t.clientX < 28;
      t0 = Date.now();
    };
    const move = (e: TouchEvent) => {
      if (x0 < 0) return;
      const t = e.touches[0];
      const dx = t.clientX - x0;
      if (Math.abs(t.clientY - y0) > 40) return void (x0 = -1);
      if (menu) {
        if (dx < -60) {
          setMenu(false);
          x0 = -1;
        }
        return;
      }
      const tab = DOCK.findIndex((d) => path.startsWith(d.href));
      if (edge && dx > 60) return void (tab >= 0 ? setMenu(true) : goBack(), (x0 = -1));
      if (Math.abs(dx) < 90 || Date.now() - t0 > 600) return;
      x0 = -1;
      if (tab >= 0) {
        const next = DOCK[tab + (dx < 0 ? 1 : -1)];
        if (next) router.push(next.href, { transitionTypes: [dx < 0 ? "gp-fwd" : "gp-back"] } as never);
      } else if (dx > 0) goBack();
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    return () => (window.removeEventListener("touchstart", start), window.removeEventListener("touchmove", move));
  }, [menu, setMenu, path, router, goBack]);
  // Navigating from the drawer keeps it open; the card shows the new page from its top.
  useEffect(() => {
    if (stage.current && document.documentElement.hasAttribute("data-menu")) stage.current.scrollTop = 0;
  }, [path]);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [menu, setMenu]);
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
    // New page: start with the full header and tab bar, not the previous page's scrolled state.
    html.removeAttribute("data-down");
    html.removeAttribute("data-scrolled");
    const frame = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [path]);
  const reduce = me.data?.profile.reduce_motion;
  return (
    <MotionConfig reducedMotion={reduce ? "always" : "user"} transition={{ type: "spring", stiffness: 320, damping: 34 }}>
    <div className="gp gp-nav2" data-menu={menu || undefined}>
      <Drawer open={menu} path={path} name={me.data?.profile.nickname} avatar={me.data?.profile.avatar} onClose={() => setMenu(false)} />
      <div ref={stage} className="gp-stage">
      <a href="#main" className="gp-skip">Skip to content</a>
      <div className="gp-top" style={{ viewTransitionName: "gp-header" }}>
        {!isTab && (
          <button type="button" className="gp-back" aria-label="Go back" onClick={goBack}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 18l-6-6 6-6" />
            </svg>
            <span>Back</span>
          </button>
        )}
        <BrandLogo href="/dashboard" className={isTab ? undefined : "gp-logo-sub"} transitionTypes={["gp-back"]} />
        <span className="gp-top-title" aria-hidden>{title}</span>
        <Dock path={path} current={current} open={menu} onMenu={() => setMenu(!menu)} />
        <div className="gp-top-end">
          <CommandButton />
          <Buddy />
        </div>
      </div>
      <ViewTransition key={path} enter={{ "gp-fwd": "gp-fwd", "gp-back": "gp-back", default: "none" }} exit={{ "gp-fwd": "gp-fwd", "gp-back": "gp-back", default: "none" }} default="none">
        <main className="gp-main" id="main" tabIndex={-1}>{children}</main>
        <footer className="gp-foot">
          <div className="gp-foot-cols">
            <div className="gp-foot-brand">
              <BrandLogo href="/dashboard" />
              <p>A calm study space for school nights. Built for the GlenTech Summit AI Hackathon.</p>
            </div>
            <nav aria-label="Product"><b>Product</b><Link href="/dashboard">Today</Link><Link href="/tonight">Tonight</Link><Link href="/learn">Study</Link><Link href="/papers">Past papers</Link><Link href="/schedule">Timetable</Link></nav>
            <nav aria-label="People"><b>People</b><Link href="/friends">Friends</Link><Link href="/settings">Parents &amp; teachers</Link></nav>
            <nav aria-label="Trust"><b>Trust</b><Link href="/about">How AI is used</Link><Link href="/settings">Your data</Link><Link href="/about#credits">Credits</Link></nav>
          </div>
          <div className="gp-foot-wrap" aria-hidden>
            <div className="gp-foot-word">Grind<b>Pal</b></div>
            <span className="gp-foot-peek"><Pal state="love" size={110} /></span>
          </div>
          <div className="gp-foot-bottom"><span>© 2026 GrindPal</span></div>
        </footer>
      </ViewTransition>
      </div>
      <Tour />
      <PalWalker />
      <CommandPalette />
      <WipeReveal />
      <MotionKit />
      <Toaster position="top-center" theme="dark" offset={{ top: 92 }} /* clears the desktop top bar (86px) and its nav pill */ mobileOffset={{ top: 12 }} toastOptions={{ className: "gp-sonner", duration: 2600 }} />
    </div>
    </MotionConfig>
  );
}
