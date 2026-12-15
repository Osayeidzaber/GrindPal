"use client";
import { Empty } from "@/components/gp/empty";
import { haptic } from "@/components/gp/haptic";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { Pal } from "@/components/gp/pal";
import { CountUp } from "@/components/gp/motion";
import { CutoutCard } from "@/components/cult/cutout-card";
import { TextureCard } from "@/components/cult/texture-card";
import type { Mood } from "@/lib/game/companions";
import { Bar, ErrorNote, Rows } from "@/components/gp/ui";

type Mission = { key: string; title: string; goal: number; have: number; xp: number; coins: number; complete: boolean; claimed: boolean };
type Boss = {
  examId: string; name: string; hp: number; maxHp: number; hpPercent: number; defeated: boolean; rewardClaimed: boolean; taunt: string; howToHit: string;
  exam: { title: string; daysLeft: number }; subject: { color: string } | null;
};
type Game = {
  player: { nickname: string; title: string | null; level: number; rank: string; xpIntoLevel: number; xpForNext: number; progress: number; coins: number; streak: number; streakFreezes: number; xpToday: number };
  companion: { nickname: string; species: string; mood: Mood; line: string };
  missions: Mission[];
  bosses: Boss[];
  achievements: { key: string; title: string; desc: string; unlocked: boolean }[];
};
const GO: Record<string, string> = { diary: "/diary", focus25: "/focus", cards10: "/learn", quiz1: "/learn", hard70: "/learn" };

type Shop = { coins: number; items: { key: string; kind: string; name: string; price: number; min_level: number; owned: number }[] };

// Themes and skins are left out: the app keeps one dark look, and the mascot art has no variants yet.
const SHOWN = new Set(["consumable", "title"]);

export default function Play() {
  const game = useApi<Game>("/api/game", "POST");
  const shop = useApi<Shop>("/api/game/shop");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Every reward is re-checked and paid by the server; the page only reloads the totals afterwards.
  const act = async (id: string, run: () => Promise<string>) => {
    setErr(null);
    setBusy(id);
    try {
      toast.success(await run());
      game.reload();
      shop.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const claimMission = (m: Mission) =>
    act(m.key, async () => (await api("/api/game/missions/claim", { body: { key: m.key } }), haptic("success"), `+${m.xp} XP, +${m.coins} coins`));
  const claimBoss = (b: Boss) =>
    act(b.examId, async () => (await api("/api/game/bosses/claim", { body: { examId: b.examId } }), haptic("success"), `${b.name} defeated: +250 XP, +50 coins`));
  const buy = (key: string, name: string) => act(key, async () => (await api("/api/game/shop", { body: { item: key } }), `Bought ${name}`));
  const equip = (key: string | null) =>
    act(key ?? "none", async () => (await api("/api/game/equip", { body: { slot: "title", item: key } }), key ? "Title equipped" : "Title removed"));

  const g = game.data;
  const p = g?.player;
  const unlocked = g?.achievements.filter((a) => a.unlocked).length ?? 0;
  return (
    <div className="st" style={{ gap: 16 }}>
      <ErrorNote>{game.error || shop.error || err}</ErrorNote>
      {!g || !p ? (
        <Rows n={2} h={120} />
      ) : (
        <div className="g a">
          <section className="c8 t hero stack-sm" aria-label="Your level" style={{ flexDirection: "row", alignItems: "center", gap: 20, padding: 24 }}>
            <Pal state={g.companion.mood} size={120} />
            <div className="st" style={{ flex: 1, minWidth: 0, gap: 8 }}>
              <span className="dm sm">{g.companion.nickname} · {g.companion.species}: &ldquo;{g.companion.line}&rdquo;</span>
              <div className="fx"><h1>Level {p.level}</h1><span className="tag">{p.rank}</span>{p.title && <span className="tag">{shop.data?.items.find((i) => i.key === p.title)?.name}</span>}</div>
              <Bar percent={p.progress} color="var(--pink)" />
              <div className="fx sp sm dm"><span>{p.xpIntoLevel > 0 ? <><CountUp value={p.xpIntoLevel} /> / {p.xpForNext} XP to Level {p.level + 1}</> : <>{p.xpForNext} XP to Level {p.level + 1}</>}</span><span>XP comes from real study</span></div>
            </div>
          </section>
          <section className="c4 g" style={{ gap: 12 }} aria-label="Totals">
            {([[p.coins, "coins", "var(--lav)"], [p.streak, "day streak", "var(--orange)"], [p.streakFreezes, "streak freezes", ""], [unlocked, "badges", ""]] as const).map(([v, l, tile]) => (
              <div key={l} className={`c6 t pg-stat${tile ? " solid" : ""}`} style={{ gap: 4, background: tile || undefined }}><span className="big roll" style={{ fontSize: 30 }}><CountUp value={v} /></span><span className="sm dm">{l}</span></div>
            ))}
          </section>
        </div>
      )}
      {g && (
        <div className="g a">
          <section className="c6 t"><div className="fx sp"><h2>Today&apos;s missions</h2><span className="sm dm">reset at midnight</span></div>
          <div className="gp-list" aria-label="Today's missions">
            {g.missions.map((m) => (
              <div key={m.key} style={{ flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                  <b>{m.title}</b>
                  <span className="gp-sub" style={{ display: "block" }}>{Math.min(m.have, m.goal)} / {m.goal} · {m.xp} XP, {m.coins} coins</span>
                  <div style={{ marginTop: 8 }}><Bar percent={Math.min(100, (100 * m.have) / m.goal)} /></div>
                </div>
                {m.claimed ? (
                  <span className="gp-sub">Claimed</span>
                ) : (
                  m.complete ? (
                    <button type="button" className="gp-btn gp-primary" disabled={busy === m.key} onClick={() => claimMission(m)}>Claim</button>
                  ) : (
                    <Link href={GO[m.key] ?? "/dashboard"} className="gp-btn">Do it</Link>
                  )
                )}
              </div>
            ))}
          </div>
          </section>
          <section className="c6 t"><div className="fx sp"><h2>Exam bosses</h2><span className="tag">{g.bosses.filter((b) => !b.defeated).length} live</span></div>
          {g.bosses.length === 0 ? (
            <Empty mood="sleepy" small text="No exams yet. Each exam you add becomes a boss, and study in that subject does damage." cta="Add an exam" href="/exams" />
          ) : (
            <div className="gp-list" aria-label="Exam bosses">
              {g.bosses.map((b) => (
                <div key={b.examId} style={{ flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                    <b>{b.name}</b>
                    <span className="gp-sub" style={{ display: "block" }}>
                      {b.exam.title} · {b.exam.daysLeft < 0 ? "done" : b.exam.daysLeft === 0 ? "today" : `in ${b.exam.daysLeft} day${b.exam.daysLeft === 1 ? "" : "s"}`} · {b.hp} / {b.maxHp} HP
                    </span>
                    <div style={{ marginTop: 8 }}><Bar percent={b.hpPercent} color={b.subject?.color ?? "var(--dim)"} /></div>
                    <span className="gp-sub" style={{ display: "block", marginTop: 8 }}>{b.defeated ? b.howToHit : b.taunt}</span>
                  </div>
                  {b.defeated && !b.rewardClaimed && (
                    <button type="button" className="gp-btn gp-primary" disabled={busy === b.examId} onClick={() => claimBoss(b)}>Claim</button>
                  )}
                  {!b.defeated && <Link href="/focus" className="gp-btn">Fight: focus</Link>}
                  {b.rewardClaimed && <span className="gp-sub">Beaten</span>}
                </div>
              ))}
            </div>
          )}
          </section>
          <section className="c12 t"><div className="fx sp"><h2>Badges</h2><span className="sm dm">{unlocked} of {g.achievements.length}</span></div>
          <div className="tx-grid" aria-label="Badges">
            {g.achievements.map((a) => (
              <div key={a.key} style={{ opacity: a.unlocked ? 1 : 0.5 }}>
                <TextureCard glow={a.unlocked ? "var(--mint)" : undefined}>
                  <span className="cc-label">{a.unlocked ? "Unlocked" : "Locked"}</span>
                  <b>{a.title}</b>
                  <span className="gp-sub">{a.desc}</span>
                </TextureCard>
              </div>
            ))}
          </div>
          </section>
        </div>
      )}
      <section className="t a"><div className="fx sp"><h2>Shop</h2><span className="sm dm">{shop.data ? `${shop.data.coins} coins to spend` : "…"}</span></div>
      {!shop.data ? (
            <Rows n={3} h={58} />
          ) : (
            <div className="cc-grid" aria-label="Shop">
              {shop.data.items.filter((i) => SHOWN.has(i.kind)).map((i) => {
                const locked = (p?.level ?? 1) < i.min_level;
                const ownedTitle = i.kind === "title" && i.owned > 0;
                const equipped = ownedTitle && p?.title === i.key;
                return (
                  <CutoutCard key={i.key} dim={locked} label={i.kind === "consumable" ? "Power-up" : "Title"}
                    pin={equipped ? "Wearing" : ownedTitle ? "Owned" : locked ? `Level ${i.min_level}` : `${i.price} coins`}>
                    <b>{i.name.replace(/^Title: /, "")}</b>
                    <span className="gp-sub">
                      {i.kind === "consumable" ? `Saves your streak on a missed day. You have ${i.owned}.` : "Shown under your level."}
                      {locked ? ` Unlocks at level ${i.min_level}.` : ""}
                    </span>
                    {ownedTitle ? (
                      <button type="button" className="gp-btn" disabled={busy !== null} onClick={() => equip(equipped ? null : i.key)}>{equipped ? "Remove" : "Wear"}</button>
                    ) : (
                      <button type="button" className="gp-btn gp-primary" disabled={locked || busy !== null || (shop.data?.coins ?? 0) < i.price} onClick={() => buy(i.key, i.name)}>
                        Buy for {i.price}
                      </button>
                    )}
                  </CutoutCard>
                );
              })}
            </div>
          )}
      </section>
    </div>
  );
}
