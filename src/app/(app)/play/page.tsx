"use client";
import { useState } from "react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/client";
import { Pal } from "@/components/gp/pal";
import { CountUp } from "@/components/gp/motion";
import { CutoutCard } from "@/components/cult/cutout-card";
import { TextureCard } from "@/components/cult/texture-card";
import type { Mood } from "@/lib/game/companions";
import { Bar, ErrorNote, PageHead, Rows, Segmented, Swap } from "@/components/gp/ui";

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
type Shop = { coins: number; items: { key: string; kind: string; name: string; price: number; min_level: number; owned: number }[] };

// Themes and skins are left out: the app keeps one dark look, and the mascot art has no variants yet.
const SHOWN = new Set(["consumable", "title"]);

export default function Play() {
  const game = useApi<Game>("/api/game", "POST");
  const shop = useApi<Shop>("/api/game/shop");
  const [tab, setTab] = useState<"missions" | "bosses" | "shop" | "badges">("missions");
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
    act(m.key, async () => (await api("/api/game/missions/claim", { body: { key: m.key } }), `+${m.xp} XP, +${m.coins} coins`));
  const claimBoss = (b: Boss) =>
    act(b.examId, async () => (await api("/api/game/bosses/claim", { body: { examId: b.examId } }), `${b.name} defeated: +250 XP, +50 coins`));
  const buy = (key: string, name: string) => act(key, async () => (await api("/api/game/shop", { body: { item: key } }), `Bought ${name}`));
  const equip = (key: string | null) =>
    act(key ?? "none", async () => (await api("/api/game/equip", { body: { slot: "title", item: key } }), key ? "Title equipped" : "Title removed"));

  const g = game.data;
  const p = g?.player;
  return (
    <>
      <PageHead title="Pal & rewards" sub="XP comes from real study: homework, focus time, quizzes and flashcards.">
        <Segmented
          label="Show"
          value={tab}
          onChange={setTab}
          options={[
            { value: "missions", label: "Missions" },
            { value: "bosses", label: "Bosses" },
            { value: "shop", label: "Shop" },
            { value: "badges", label: "Badges" },
          ]}
        />
      </PageHead>
      <ErrorNote>{game.error || shop.error || err}</ErrorNote>

      {!g || !p ? (
        <Rows n={2} h={96} />
      ) : (
        <section className="gp-hero" aria-label="Your level">
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Pal state={g.companion.mood} size={64} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <span className="gp-sub">{g.companion.nickname} · {g.companion.species}</span>
              <p style={{ marginTop: 4 }}>{g.companion.line}</p>
            </div>
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
              <span className="gp-big" style={{ fontSize: 28 }}>Level {p.level} · {p.rank}</span>
              <span className="gp-sub"><CountUp value={p.xpIntoLevel} /> / {p.xpForNext} XP</span>
            </div>
            <div style={{ marginTop: 10 }}><Bar percent={p.progress} /></div>
            {p.title && <p className="gp-sub" style={{ marginTop: 8 }}>{shop.data?.items.find((i) => i.key === p.title)?.name.replace(/^Title: /, "")}</p>}
          </div>
          <div className="gp-list gp-stats" aria-label="Totals">
            <div><b><CountUp value={p.coins} /></b><span className="gp-sub">coins</span></div>
            <div><b><CountUp value={p.streak} /></b><span className="gp-sub">day streak</span></div>
            <div><b><CountUp value={p.streakFreezes} /></b><span className="gp-sub">freezes</span></div>
          </div>
        </section>
      )}

      <Swap k={tab}>
        {!g ? null : tab === "missions" ? (
          <div className="gp-list" aria-label="Today's missions">
            {g.missions.map((m) => (
              <div key={m.key} style={{ flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                  <b>{m.title}</b>
                  <span className="gp-sub" style={{ display: "block" }}>{Math.min(m.have, m.goal)} / {m.goal} · {m.xp} XP, {m.coins} coins</span>
                  <div style={{ marginTop: 6 }}><Bar percent={Math.min(100, (100 * m.have) / m.goal)} /></div>
                </div>
                {m.claimed ? (
                  <span className="gp-sub">Claimed</span>
                ) : (
                  <button type="button" className={`gp-btn${m.complete ? " gp-primary" : ""}`} disabled={!m.complete || busy === m.key} onClick={() => claimMission(m)}>
                    {m.complete ? "Claim" : "Not yet"}
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : tab === "bosses" ? (
          g.bosses.length === 0 ? (
            <p className="gp-dim">No exams yet. Each exam you add becomes a boss, and study in that subject does damage.</p>
          ) : (
            <div className="gp-list" aria-label="Exam bosses">
              {g.bosses.map((b) => (
                <div key={b.examId} style={{ flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                    <b>{b.name}</b>
                    <span className="gp-sub" style={{ display: "block" }}>
                      {b.exam.title} · {b.exam.daysLeft < 0 ? "done" : b.exam.daysLeft === 0 ? "today" : `in ${b.exam.daysLeft} day${b.exam.daysLeft === 1 ? "" : "s"}`} · {b.hp} / {b.maxHp} HP
                    </span>
                    <div style={{ marginTop: 6 }}><Bar percent={b.hpPercent} color={b.subject?.color ?? "var(--dim)"} /></div>
                    <span className="gp-sub" style={{ display: "block", marginTop: 6 }}>{b.defeated ? b.howToHit : b.taunt}</span>
                  </div>
                  {b.defeated && !b.rewardClaimed && (
                    <button type="button" className="gp-btn gp-primary" disabled={busy === b.examId} onClick={() => claimBoss(b)}>Claim</button>
                  )}
                  {b.rewardClaimed && <span className="gp-sub">Beaten</span>}
                </div>
              ))}
            </div>
          )
        ) : tab === "shop" ? (
          !shop.data ? (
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
          )
        ) : (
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
        )}
      </Swap>
    </>
  );
}
