"use client";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { Empty } from "@/components/gp/empty";
import { useConfirm } from "@/components/gp/confirm";
import { AnimatedList } from "@/components/magic/animated-list";
import { AvatarCircles } from "@/components/magic/avatar-circles";
import { CopyButton } from "@/components/cult/copy-button";
import { useEffect, useState } from "react";
import { api, fmtMin, useApi } from "@/lib/client";
import { ErrorNote, Ring, Rows, Segmented } from "@/components/gp/ui";

type Friends = { myCode: string; friends: { user_id: string; nickname: string; status: string; incoming: boolean }[] };
type Board = { board: { rank: number; nickname: string; isMe: boolean; points: number; homeworkDone: number; studyMinutes: number }[]; subjects: Record<string, { nickname: string; isMe: boolean; homeworkDone: number }[]> };

export default function FriendsPage() {
  const [confirm, confirmUi] = useConfirm();
  const [days, setDays] = useState<"1" | "7" | "30">("7");
  const friends = useApi<Friends>("/api/friends");
  const board = useApi<Board>(`/api/leaderboard?days=${days}`, "GET", { keep: true });
  const weekBoard = useApi<Board>("/api/leaderboard?days=7");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pact, setPact] = useState<{ partner: string; target: number } | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("gp_friend_pact_v1") ?? "null") as { partner: string; target: number } | null;
      if (saved?.partner && saved?.target) setTimeout(() => setPact(saved), 0);
    } catch {}
  }, []);

  const savePact = (next: { partner: string; target: number } | null) => {
    setPact(next);
    try {
      if (next) localStorage.setItem("gp_friend_pact_v1", JSON.stringify(next));
      else localStorage.removeItem("gp_friend_pact_v1");
    } catch {}
  };

  const add = async () => {
    setErr(null);
    try {
      const r = await api<{ status: string }>("/api/friends", { body: { code } });
      setMsg(r.status === "accepted" ? "You're now friends." : "Request sent.");
      setCode("");
      friends.reload();
      board.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const respond = async (id: string, accept: boolean) => {
    try {
      await api(`/api/friends/${id}`, { body: { accept } });
      friends.reload();
      board.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const unfriend = async (id: string, name: string, pending: boolean) => {
    const yes = await confirm(pending
      ? { title: `Cancel your request to ${name}?`, detail: "They won't see it any more. You can send a new one later.", action: "Cancel request" }
      : { title: `Remove ${name} from your friends?`, detail: "You'll stop seeing each other's totals and leaderboard. You can add them again with their code.", action: "Remove friend" });
    if (!yes) return;
    try {
      await api(`/api/friends/${id}`, { method: "DELETE" });
      friends.reload();
      board.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const incoming = friends.data?.friends.filter((f) => f.status === "pending" && f.incoming) ?? [];
  const mine = friends.data?.friends.filter((f) => f.status === "accepted" || (f.status === "pending" && !f.incoming)) ?? [];
  const acceptedNames = mine.filter((f) => f.status === "accepted").map((f) => f.nickname);
  const weekRows = weekBoard.data?.board ?? [];
  const meWeek = weekRows.find((r) => r.isMe)?.studyMinutes ?? 0;
  const activePartner = pact && acceptedNames.includes(pact.partner) ? pact.partner : acceptedNames[0] ?? null;
  const pactTarget = pact?.target ?? 200;
  const partnerWeek = activePartner ? (weekRows.find((r) => !r.isMe && r.nickname === activePartner)?.studyMinutes ?? 0) : 0;
  const combinedWeek = meWeek + partnerWeek;
  const pactPct = Math.min(100, Math.round((100 * combinedWeek) / Math.max(1, pactTarget)));
  const rows = board.data?.board ?? [];
  const [boardList] = useAutoAnimate<HTMLDivElement>({ duration: 280, easing: "cubic-bezier(.32,.72,0,1)" }); // rank changes slide, so they're noticed

  return (
    <div className="st" style={{ gap: 16 }}>
      <div className="head">
        <div className="st" style={{ gap: 4 }}>
          <h1 className="ta"><span>Friends</span></h1>
          <span className="dm">Friends only see these totals, never your tasks or marks.</span>
        </div>
        <Segmented label="Period" value={days} onChange={setDays} options={[{ value: "1", label: "Today" }, { value: "7", label: "Week" }, { value: "30", label: "Month" }]} />
      </div>
      <ErrorNote>{err || board.error}</ErrorNote>
      <div className="gp-grid" style={{ alignItems: "start" }}>
        <section className="t" style={{ gridColumn: "span 7" }}>
          <div className="fx sp"><h2>Leaderboard</h2><span className="sm dm">points from homework and focus</span></div>
          {board.loading ? (
            <Rows n={3} h={60} />
          ) : (
            <div className="st alist" ref={boardList}>
              {rows.map((r) => (
                <div key={r.isMe ? "me" : r.nickname} className="row" style={{ outline: r.isMe ? "1px solid var(--mint)" : undefined, outlineOffset: -1 }}>
                  <b className="num" style={{ width: 24, color: r.rank === 1 ? "var(--orange)" : "var(--dim)" }}>{r.rank}</b>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                    <b>{r.isMe ? "You" : r.nickname}</b>
                    <span className="gp-sub">{r.homeworkDone} homework · {fmtMin(r.studyMinutes)}</span>
                  </span>
                  <span className="num" style={{ minWidth: 56, paddingRight: 4, textAlign: "right" }}><b>{r.points}</b><div className="gp-sub">pts</div></span>
                </div>
              ))}
            </div>
          )}
          {!board.loading && rows.length <= 1 && <p className="gp-sub" style={{ padding: "0 4px" }}>Add a friend with their code to compare.</p>}
          {incoming.length > 0 && (
            <>
              <span className="lb">Requests</span>
              <div className="st">
                {incoming.map((f) => (
                  <div key={f.user_id} className="row">
                    <b style={{ flex: 1 }}>{f.nickname}</b>
                    <button type="button" className="gp-btn" style={{ minHeight: 44 }} onClick={() => respond(f.user_id, false)}>Decline</button>
                    <button type="button" className="gp-btn gp-primary" style={{ minHeight: 44 }} onClick={() => respond(f.user_id, true)}>Accept</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
        <div className="gp-stack" style={{ gridColumn: "span 5", gap: 12 }}>
          {acceptedNames.length > 0 && activePartner && (
            <section className="t" aria-label="Weekly co-op pact">
              <div className="fx sp">
                <h2>Weekly co-op pact</h2>
                <span className="tag">{pactPct >= 100 ? "Target hit" : `${pactPct}%`}</span>
              </div>
              <div className="fx" style={{ gap: 16 }}>
                <Ring percent={pactPct} size={84} stroke={9} color={pactPct >= 100 ? "var(--mint)" : "var(--lav)"}>
                  <b className="num" style={{ fontSize: 16 }}>{pactPct}%</b>
                </Ring>
                <div className="st" style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <b>You + {activePartner}</b>
                  <span className="sm dm">{fmtMin(combinedWeek)} of {fmtMin(pactTarget)} combined this week</span>
                  <span className="sm dm">You {fmtMin(meWeek)} · {activePartner} {fmtMin(partnerWeek)}</span>
                </div>
              </div>
              <div className="fx" style={{ gap: 8 }}>
                {acceptedNames.map((n) => (
                  <button key={n} type="button" className="tag" style={{ border: 0, cursor: "pointer", minHeight: 34, background: activePartner === n ? "var(--text)" : "var(--raised)", color: activePartner === n ? "var(--ink)" : "var(--text)" }} onClick={() => savePact({ partner: n, target: pactTarget })}>
                    {n}
                  </button>
                ))}
              </div>
              <div className="fx" style={{ gap: 8 }}>
                {([120, 200, 360] as const).map((t) => (
                  <button key={t} type="button" className="copy" style={{ borderColor: pactTarget === t ? "var(--mint)" : undefined, color: pactTarget === t ? "var(--mint)" : undefined }} onClick={() => savePact({ partner: activePartner, target: t })}>
                    {fmtMin(t)} goal
                  </button>
                ))}
              </div>
            </section>
          )}
          <section className="t">
          <h2>Add friends</h2>
          <div className="st">
            <div className="row">
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="gp-sub">Your code</span>
                <b style={{ fontSize: 22, letterSpacing: "0.08em", fontVariantNumeric: "tabular-nums" }}>{friends.data?.myCode ?? "–"}</b>
              </span>
              {friends.data && <CopyButton value={friends.data.myCode} onFail={() => setMsg("Couldn't copy. Select the code and copy it by hand.")} />}
            </div>
            <form className="fx" style={{ flexWrap: "nowrap" }} onSubmit={(e) => (e.preventDefault(), add())}>
              <input className="gp-input" aria-label="Friend's code" style={{ flex: 1 }} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Their code" maxLength={12} autoComplete="off" />
              <button className="gp-btn gp-primary" style={{ minHeight: 46 }} disabled={code.length < 6}>Add</button>
            </form>
          </div>
          {msg && <span role="status" className="sm dm">{msg}</span>}
          </section>
          {friends.data && mine.length === 0 && incoming.length === 0 && (
            <section className="t"><Empty mood="sleepy" text="No friends yet. Share your friend code above and compare focus minutes, never your work." /></section>
          )}
          {mine.length > 0 && (
            <>
              <section className="t">
              <div className="fx sp"><h2>Your friends</h2><AvatarCircles names={mine.filter((f) => f.status === "accepted").map((f) => f.nickname)} /></div>
              <AnimatedList className="st gp-anim">
                {mine.map((f) => (
                  <div key={f.user_id} className="row">
                    <span style={{ flex: 1, minWidth: 0 }}>{f.nickname}{f.status === "pending" && <span className="gp-sub"> · request sent</span>}</span>
                    <button type="button" className="gp-btn" onClick={() => unfriend(f.user_id, f.nickname, f.status === "pending")}>{f.status === "pending" ? "Cancel" : "Remove"}</button>
                  </div>
                ))}
              </AnimatedList>
              </section>
            </>
          )}
          {board.data && Object.keys(board.data.subjects).length > 0 && (
            <>
              <section className="t">
              <h2>Homework by subject</h2>
              <div className="st">
                {Object.entries(board.data.subjects).map(([subject, people]) => (
                  <div key={subject} className="row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
                    <b>{subject}</b>
                    <span className="gp-sub">{people.map((p) => `${p.isMe ? "You" : p.nickname} ${p.homeworkDone}`).join(" · ")}</span>
                  </div>
                ))}
              </div>
              </section>
            </>
          )}
        </div>
      </div>
      {confirmUi}
    </div>
  );
}
